using System;
using System.Collections.Generic;
using System.Diagnostics;
using System.Drawing;
using System.IO;
using System.IO.Compression;
using System.Net;
using System.Reflection;
using System.Text;
using System.Threading;
using System.Windows.Forms;

namespace BaseballAcademyLauncher
{
    internal static class Program
    {
        private const int BasePort = 41789;
        private const int MaxPortOffsets = 20;
        private const double HeartbeatTimeoutSeconds = 60.0;
        private const double ClientCloseGraceSeconds = 3.0;
        private const string AppTitle = "\u9752\u6625\u5168\u5792\u6253\uff1a\u68d2\u7403\u5b66\u9662\u7269\u8bed";
        private const string ResourceName = "dist.zip";
        private static readonly Dictionary<string, byte[]> Assets = new Dictionary<string, byte[]>(StringComparer.OrdinalIgnoreCase);
        private static readonly object _logLock = new object();
        private static readonly object _clientsLock = new object();
        private static readonly Dictionary<string, DateTime> _activeClients = new Dictionary<string, DateTime>(StringComparer.Ordinal);
        private static HttpListener _listener;
        private static volatile bool _running = true;
        private static long _lastHeartbeatTicks = 0;
        private static long _lastByeTicks = 0;
        private static volatile bool _clientConnected = false;
        private static string _logPath;

        [STAThread]
        private static int Main(string[] args)
        {
            bool smokeTest = false;
            if (args != null)
            {
                for (int i = 0; i < args.Length; i++)
                {
                    if (string.Equals(args[i], "--smoke-test", StringComparison.OrdinalIgnoreCase))
                    {
                        smokeTest = true;
                    }
                }
            }

            if (!smokeTest) InitLog();
            Log("Launcher starting. smokeTest=" + smokeTest);

            bool createdNew;
            using (Mutex mutex = new Mutex(true, "Local\\BaseballAcademy_SingleExe_Instance", out createdNew))
            {
                if (!createdNew && !smokeTest)
                {
                    Log("Existing instance detected. Opening running URL.");
                    string existingUrl = FindRunningServerUrl();
                    if (!string.IsNullOrEmpty(existingUrl))
                    {
                        LaunchBrowserOnly(existingUrl);
                    }
                    else
                    {
                        MessageBox.Show(
                            AppTitle + " \u5df2\u5728\u8fd0\u884c\u4e2d\uff0c\u8bf7\u5728\u4efb\u52a1\u680f\u5207\u6362\u5230\u6e38\u620f\u7a97\u53e3\u3002",
                            AppTitle,
                            MessageBoxButtons.OK,
                            MessageBoxIcon.Information
                        );
                    }
                    return 0;
                }

                try
                {
                    LoadEmbeddedAssets();
                    Log("Loaded embedded assets: " + Assets.Count);
                    int port = StartHttpServer();
                    string url = string.Format("http://127.0.0.1:{0}/", port);
                    Log("HTTP server listening on " + url);

                    WaitForServerReady(url);
                    Log("HTTP server self-check passed.");

                    if (smokeTest)
                    {
                        int exitCode = RunSmokeTest(url);
                        StopHttpServer();
                        return exitCode;
                    }

                    string browserPath = FindChromiumBrowser();
                    if (!string.IsNullOrEmpty(browserPath))
                    {
                        Log("Launching standalone window via: " + browserPath);
                        RunStandaloneBrowserWindow(browserPath, url);
                    }
                    else
                    {
                        Log("No Edge/Chrome found. Using default browser + tray.");
                        RunFallbackDefaultBrowser(url);
                    }

                    Log("Shutting down HTTP server cleanly.");
                    StopHttpServer();
                    return 0;
                }
                catch (Exception ex)
                {
                    Log("FATAL: " + ex.ToString());
                    StopHttpServer();
                    if (!smokeTest)
                    {
                        MessageBox.Show(
                            "\u542f\u52a8\u6e38\u620f\u5931\u8d25\uff1a\r\n" + ex.Message,
                            AppTitle,
                            MessageBoxButtons.OK,
                            MessageBoxIcon.Error
                        );
                    }
                    return 1;
                }
            }
        }

        private static void InitLog()
        {
            try
            {
                string dir = Path.Combine(
                    Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData),
                    "BaseballAcademy"
                );
                Directory.CreateDirectory(dir);
                _logPath = Path.Combine(dir, "launcher.log");
            }
            catch
            {
                _logPath = null;
            }
        }

        private static void Log(string msg)
        {
            if (string.IsNullOrEmpty(_logPath)) return;
            try
            {
                string line = string.Format("[{0:yyyy-MM-dd HH:mm:ss}] {1}{2}", DateTime.Now, msg, Environment.NewLine);
                lock (_logLock)
                {
                    File.AppendAllText(_logPath, line, Encoding.UTF8);
                }
            }
            catch { }
        }

        private static string FindRunningServerUrl()
        {
            for (int offset = 0; offset < MaxPortOffsets; offset++)
            {
                string url = string.Format("http://127.0.0.1:{0}/", BasePort + offset);
                try
                {
                    using (WebClient client = new WebClient())
                    {
                        client.Proxy = null;
                        string res = client.DownloadString(url + "__health");
                        if (string.Equals(res, "baseball-academy-ok", StringComparison.Ordinal))
                        {
                            return url;
                        }
                    }
                }
                catch { }
            }
            return null;
        }

        private static void LoadEmbeddedAssets()
        {
            Assembly asm = Assembly.GetExecutingAssembly();
            using (Stream stream = asm.GetManifestResourceStream(ResourceName))
            {
                if (stream == null)
                {
                    throw new InvalidOperationException("Embedded game bundle (dist.zip) not found.");
                }

                using (ZipArchive archive = new ZipArchive(stream, ZipArchiveMode.Read))
                {
                    foreach (ZipArchiveEntry entry in archive.Entries)
                    {
                        if (string.IsNullOrEmpty(entry.Name))
                        {
                            continue;
                        }

                        string normalized = entry.FullName.Replace('\\', '/').TrimStart('/');
                        using (Stream entryStream = entry.Open())
                        using (MemoryStream ms = new MemoryStream())
                        {
                            entryStream.CopyTo(ms);
                            Assets[normalized] = ms.ToArray();
                        }
                    }
                }
            }

            if (!Assets.ContainsKey("index.html"))
            {
                throw new InvalidOperationException("Embedded bundle is missing index.html.");
            }

            // Inject lightweight heartbeat into index.html so the server stays alive while the window is open
            // even if Edge hands off its launcher process to a background process.
            string html = Encoding.UTF8.GetString(Assets["index.html"]);
            string heartbeatScript =
                "<script>(function(){" +
                "var cid=Math.random().toString(36).slice(2)+Date.now().toString(36);" +
                "function ping(){fetch('/__ping?cid='+encodeURIComponent(cid),{cache:'no-store'}).catch(function(){});}" +
                "ping();setInterval(ping,2000);" +
                "window.addEventListener('pagehide',function(){if(navigator.sendBeacon){navigator.sendBeacon('/__bye?cid='+encodeURIComponent(cid));}});" +
                "})();</script></body>";
            int bodyIdx = html.LastIndexOf("</body>", StringComparison.OrdinalIgnoreCase);
            if (bodyIdx >= 0)
            {
                html = html.Substring(0, bodyIdx) + heartbeatScript + html.Substring(bodyIdx + 7);
            }
            else
            {
                html = html + heartbeatScript;
            }
            Assets["index.html"] = Encoding.UTF8.GetBytes(html);
        }

        private static int StartHttpServer()
        {
            Exception lastError = null;
            for (int offset = 0; offset < MaxPortOffsets; offset++)
            {
                int port = BasePort + offset;
                HttpListener candidate = new HttpListener();
                candidate.Prefixes.Add(string.Format("http://127.0.0.1:{0}/", port));
                try
                {
                    candidate.Start();
                    _listener = candidate;
                    Thread serverThread = new Thread(ServeLoop);
                    serverThread.IsBackground = true;
                    serverThread.Start();
                    return port;
                }
                catch (Exception ex)
                {
                    lastError = ex;
                    try { candidate.Close(); } catch { }
                }
            }

            throw new InvalidOperationException("Unable to bind local game server port.", lastError);
        }

        private static void WaitForServerReady(string url)
        {
            Exception lastError = null;
            for (int i = 0; i < 20; i++)
            {
                try
                {
                    using (WebClient client = new WebClient())
                    {
                        client.Proxy = null;
                        string res = client.DownloadString(url + "__health");
                        if (string.Equals(res, "baseball-academy-ok", StringComparison.Ordinal))
                        {
                            return;
                        }
                    }
                }
                catch (Exception ex)
                {
                    lastError = ex;
                    Thread.Sleep(50);
                }
            }
            throw new InvalidOperationException("Local game server failed health check at " + url, lastError);
        }

        private static void StopHttpServer()
        {
            _running = false;
            HttpListener listener = _listener;
            _listener = null;
            if (listener != null)
            {
                try { listener.Stop(); } catch { }
                try { listener.Close(); } catch { }
            }
        }

        private static void ServeLoop()
        {
            while (_running && _listener != null && _listener.IsListening)
            {
                HttpListenerContext context = null;
                try
                {
                    context = _listener.GetContext();
                }
                catch
                {
                    if (!_running)
                    {
                        break;
                    }
                    continue;
                }

                ThreadPool.QueueUserWorkItem(delegate (object state)
                {
                    HandleRequest((HttpListenerContext)state);
                }, context);
            }
        }

        private static void HandleRequest(HttpListenerContext context)
        {
            try
            {
                string rawPath = context.Request.Url.AbsolutePath;
                if (string.Equals(rawPath, "/__health", StringComparison.OrdinalIgnoreCase))
                {
                    WriteText(context, 200, "baseball-academy-ok");
                    return;
                }

                if (string.Equals(rawPath, "/__ping", StringComparison.OrdinalIgnoreCase))
                {
                    string cid = context.Request.QueryString["cid"];
                    if (string.IsNullOrEmpty(cid))
                    {
                        cid = "default";
                    }
                    DateTime nowUtc = DateTime.UtcNow;
                    lock (_clientsLock)
                    {
                        _activeClients[cid] = nowUtc;
                    }
                    _clientConnected = true;
                    Interlocked.Exchange(ref _lastHeartbeatTicks, nowUtc.Ticks);
                    WriteText(context, 200, "ok");
                    return;
                }

                if (string.Equals(rawPath, "/__bye", StringComparison.OrdinalIgnoreCase))
                {
                    string cid = context.Request.QueryString["cid"];
                    lock (_clientsLock)
                    {
                        if (!string.IsNullOrEmpty(cid))
                        {
                            _activeClients.Remove(cid);
                        }
                        else
                        {
                            _activeClients.Remove("default");
                        }
                    }
                    Interlocked.Exchange(ref _lastByeTicks, DateTime.UtcNow.Ticks);
                    WriteText(context, 200, "bye");
                    return;
                }

                if (string.Equals(rawPath, "/favicon.ico", StringComparison.OrdinalIgnoreCase))
                {
                    byte[] iconPayload;
                    if (Assets.TryGetValue("favicon.ico", out iconPayload))
                    {
                        context.Response.StatusCode = 200;
                        context.Response.ContentType = "image/x-icon";
                        context.Response.Headers["Cache-Control"] = "public, max-age=3600";
                        context.Response.ContentLength64 = iconPayload.Length;
                        context.Response.OutputStream.Write(iconPayload, 0, iconPayload.Length);
                        context.Response.Close();
                        return;
                    }
                    if (Assets.TryGetValue("apple-touch-icon.png", out iconPayload))
                    {
                        context.Response.StatusCode = 200;
                        context.Response.ContentType = "image/png";
                        context.Response.Headers["Cache-Control"] = "public, max-age=3600";
                        context.Response.ContentLength64 = iconPayload.Length;
                        context.Response.OutputStream.Write(iconPayload, 0, iconPayload.Length);
                        context.Response.Close();
                        return;
                    }
                    context.Response.StatusCode = 204;
                    context.Response.ContentLength64 = 0;
                    context.Response.Close();
                    return;
                }

                string key = Uri.UnescapeDataString(rawPath).TrimStart('/');
                if (string.IsNullOrEmpty(key))
                {
                    key = "index.html";
                }

                byte[] payload;
                if (!Assets.TryGetValue(key, out payload))
                {
                    if (!key.Contains(".") && Assets.TryGetValue("index.html", out payload))
                    {
                        key = "index.html";
                    }
                    else
                    {
                        Log("404: " + key);
                        WriteText(context, 404, "Not Found");
                        return;
                    }
                }

                if (string.Equals(key, "index.html", StringComparison.OrdinalIgnoreCase))
                {
                    _clientConnected = true;
                    Interlocked.Exchange(ref _lastHeartbeatTicks, DateTime.UtcNow.Ticks);
                }

                context.Response.StatusCode = 200;
                context.Response.ContentType = GetMimeType(key);
                context.Response.Headers["Access-Control-Allow-Origin"] = "*";
                context.Response.Headers["Cache-Control"] = key.EndsWith(".html", StringComparison.OrdinalIgnoreCase)
                    ? "no-cache"
                    : "public, max-age=3600";
                context.Response.ContentLength64 = payload.Length;
                context.Response.OutputStream.Write(payload, 0, payload.Length);
                context.Response.Close();
            }
            catch
            {
                try { context.Response.Abort(); } catch { }
            }
        }

        private static void WriteText(HttpListenerContext context, int statusCode, string text)
        {
            byte[] bytes = Encoding.UTF8.GetBytes(text);
            context.Response.StatusCode = statusCode;
            context.Response.ContentType = "text/plain; charset=utf-8";
            context.Response.Headers["Cache-Control"] = "no-store";
            context.Response.ContentLength64 = bytes.Length;
            context.Response.OutputStream.Write(bytes, 0, bytes.Length);
            context.Response.Close();
        }

        private static string GetMimeType(string path)
        {
            string ext = Path.GetExtension(path);
            if (string.IsNullOrEmpty(ext))
            {
                return "application/octet-stream";
            }

            switch (ext.ToLowerInvariant())
            {
                case ".html":
                case ".htm":
                    return "text/html; charset=utf-8";
                case ".js":
                case ".mjs":
                    return "application/javascript; charset=utf-8";
                case ".css":
                    return "text/css; charset=utf-8";
                case ".json":
                    return "application/json; charset=utf-8";
                case ".webmanifest":
                    return "application/manifest+json; charset=utf-8";
                case ".svg":
                    return "image/svg+xml";
                case ".png":
                    return "image/png";
                case ".jpg":
                case ".jpeg":
                    return "image/jpeg";
                case ".mp3":
                    return "audio/mpeg";
                case ".webp":
                    return "image/webp";
                case ".gif":
                    return "image/gif";
                case ".ico":
                    return "image/x-icon";
                case ".woff":
                    return "font/woff";
                case ".woff2":
                    return "font/woff2";
                case ".ttf":
                    return "font/ttf";
                case ".txt":
                    return "text/plain; charset=utf-8";
                default:
                    return "application/octet-stream";
            }
        }

        private static string FindChromiumBrowser()
        {
            string programFilesX86 = Environment.GetEnvironmentVariable("ProgramFiles(x86)") ?? string.Empty;
            string programFiles = Environment.GetEnvironmentVariable("ProgramFiles") ?? string.Empty;
            string localAppData = Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData) ?? string.Empty;

            string[] candidates = new string[]
            {
                Path.Combine(programFilesX86, "Microsoft", "Edge", "Application", "msedge.exe"),
                Path.Combine(programFiles, "Microsoft", "Edge", "Application", "msedge.exe"),
                Path.Combine(localAppData, "Microsoft", "Edge", "Application", "msedge.exe"),
                Path.Combine(programFiles, "Google", "Chrome", "Application", "chrome.exe"),
                Path.Combine(programFilesX86, "Google", "Chrome", "Application", "chrome.exe"),
                Path.Combine(localAppData, "Google", "Chrome", "Application", "chrome.exe")
            };

            for (int i = 0; i < candidates.Length; i++)
            {
                if (!string.IsNullOrEmpty(candidates[i]) && File.Exists(candidates[i]))
                {
                    return candidates[i];
                }
            }

            return null;
        }

        private static string BuildBrowserArgs(string url)
        {
            string localAppData = Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData);
            string profileDir = Path.Combine(localAppData, "BaseballAcademy", "Profile");
            Directory.CreateDirectory(profileDir);

            return string.Format(
                "--app={0} --user-data-dir=\"{1}\" --window-size=1280,760 --new-window --no-proxy-server --disable-background-mode --no-first-run --no-default-browser-check",
                url,
                profileDir
            );
        }

        private static void LaunchBrowserOnly(string url)
        {
            string browserPath = FindChromiumBrowser();
            if (!string.IsNullOrEmpty(browserPath))
            {
                ProcessStartInfo psi = new ProcessStartInfo();
                psi.FileName = browserPath;
                psi.Arguments = BuildBrowserArgs(url);
                psi.UseShellExecute = false;
                Process.Start(psi);
            }
            else
            {
                Process.Start(new ProcessStartInfo(url) { UseShellExecute = true });
            }
        }

        private static int PruneAndCountActiveClients(DateTime nowUtc)
        {
            lock (_clientsLock)
            {
                if (_activeClients.Count == 0)
                {
                    return 0;
                }
                List<string> expired = null;
                foreach (KeyValuePair<string, DateTime> kv in _activeClients)
                {
                    if ((nowUtc - kv.Value).TotalSeconds > HeartbeatTimeoutSeconds)
                    {
                        if (expired == null)
                        {
                            expired = new List<string>();
                        }
                        expired.Add(kv.Key);
                    }
                }
                if (expired != null)
                {
                    for (int i = 0; i < expired.Count; i++)
                    {
                        _activeClients.Remove(expired[i]);
                    }
                }
                return _activeClients.Count;
            }
        }

        private static void RunStandaloneBrowserWindow(string browserPath, string url)
        {
            ProcessStartInfo psi = new ProcessStartInfo();
            psi.FileName = browserPath;
            psi.Arguments = BuildBrowserArgs(url);
            psi.UseShellExecute = false;

            DateTime launchedAt = DateTime.UtcNow;
            Process proc = Process.Start(psi);

            try
            {
                while (_running)
                {
                    Thread.Sleep(500);

                    DateTime nowUtc = DateTime.UtcNow;
                    bool procExited = (proc == null || proc.HasExited);
                    double sinceLaunchSec = (nowUtc - launchedAt).TotalSeconds;
                    long lastTicks = Interlocked.Read(ref _lastHeartbeatTicks);
                    double sinceHeartbeatSec = lastTicks > 0
                        ? (nowUtc - new DateTime(lastTicks, DateTimeKind.Utc)).TotalSeconds
                        : double.MaxValue;
                    long lastByeTicks = Interlocked.Read(ref _lastByeTicks);
                    double sinceByeSec = lastByeTicks > 0
                        ? (nowUtc - new DateTime(lastByeTicks, DateTimeKind.Utc)).TotalSeconds
                        : double.MaxValue;
                    int activeClientCount = PruneAndCountActiveClients(nowUtc);

                    // If all known tabs explicitly closed (/__bye) and no reload/ping arrived within grace window -> exit cleanly
                    if (_clientConnected && activeClientCount == 0 && lastByeTicks > 0 && sinceByeSec > ClientCloseGraceSeconds && sinceHeartbeatSec > ClientCloseGraceSeconds)
                    {
                        Log("All client windows closed. Exiting.");
                        break;
                    }

                    // Only exit on timeout when launcher process exited AND no active client remains (generous 60s timeout for throttled/minimized tabs)
                    if (_clientConnected && procExited && activeClientCount == 0 && sinceHeartbeatSec > HeartbeatTimeoutSeconds)
                    {
                        Log("Heartbeat timed out and browser process exited. Exiting.");
                        break;
                    }

                    // Safety timeout: if browser never connected within 45s and process already exited
                    if (!_clientConnected && procExited && sinceLaunchSec > 45.0)
                    {
                        Log("Browser never connected after 45s. Exiting.");
                        break;
                    }
                }
            }
            finally
            {
                if (proc != null)
                {
                    try { proc.Dispose(); } catch { }
                }
            }
        }

        private static void RunFallbackDefaultBrowser(string url)
        {
            Process.Start(new ProcessStartInfo(url) { UseShellExecute = true });

            Application.EnableVisualStyles();
            using (NotifyIcon tray = new NotifyIcon())
            {
                Icon exeIcon = Icon.ExtractAssociatedIcon(Assembly.GetExecutingAssembly().Location);
                tray.Icon = exeIcon != null ? exeIcon : SystemIcons.Application;
                tray.Text = AppTitle;
                tray.Visible = true;

                ContextMenuStrip menu = new ContextMenuStrip();
                menu.Items.Add("\u91cd\u65b0\u6253\u5f00\u6e38\u620f", null, delegate
                {
                    Process.Start(new ProcessStartInfo(url) { UseShellExecute = true });
                });
                menu.Items.Add("\u9000\u51fa\u6e38\u620f\u670d\u52a1", null, delegate
                {
                    tray.Visible = false;
                    Application.Exit();
                });
                tray.ContextMenuStrip = menu;
                tray.ShowBalloonTip(3000, AppTitle, "\u6e38\u620f\u5df2\u5728\u6d4f\u89c8\u5668\u4e2d\u6253\u5f00\uff0c\u53f3\u952e\u6258\u76d8\u56fe\u6807\u53ef\u9000\u51fa\u3002", ToolTipIcon.Info);

                Application.Run();
            }
        }

        private static int RunSmokeTest(string url)
        {
            using (WebClient client = new WebClient())
            {
                client.Proxy = null;
                string health = client.DownloadString(url + "__health");
                if (!string.Equals(health, "baseball-academy-ok", StringComparison.Ordinal))
                {
                    return 2;
                }

                string html = client.DownloadString(url);
                if (string.IsNullOrEmpty(html) || html.IndexOf("<div id=\"root\"", StringComparison.OrdinalIgnoreCase) < 0)
                {
                    return 3;
                }
            }

            return 0;
        }
    }
}
