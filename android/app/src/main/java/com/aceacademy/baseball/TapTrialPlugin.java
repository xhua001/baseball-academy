package com.aceacademy.baseball;

import android.app.Activity;
import android.content.ContentResolver;
import android.content.Intent;
import android.net.Uri;
import android.provider.DocumentsContract;
import androidx.activity.result.ActivityResult;
import androidx.activity.result.ActivityResultLauncher;
import androidx.activity.result.contract.ActivityResultContracts;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;
import java.io.IOException;
import java.io.InputStream;
import java.io.OutputStream;
import java.nio.charset.StandardCharsets;

@CapacitorPlugin(name = "TapTrial")
public class TapTrialPlugin extends Plugin {
    private ActivityResultLauncher<Intent> createDocument;
    // Main thread only. Never serialize the save payload into an activity state Bundle.
    private PluginCall pending;

    @Override
    public void load() {
        createDocument = getBridge().registerForActivityResult(
            new ActivityResultContracts.StartActivityForResult(), this::onDocument
        );
    }

    @PluginMethod
    public void canExport(PluginCall call) {
        // Capacitor logs method arguments before plugin invocation when logging is enabled.
        call.resolve(new JSObject().put("available", !getBridge().getConfig().isLoggingEnabled()));
    }

    @PluginMethod
    public void exportBackup(PluginCall call) {
        String json = call.getString("json");
        if (json == null || json.isEmpty() || getBridge().getConfig().isLoggingEnabled()) {
            call.reject("当前环境无法安全导出存档。");
            return;
        }
        getActivity().runOnUiThread(() -> {
            if (pending != null || getActivity().isFinishing() || getActivity().isDestroyed()) {
                call.reject("当前无法开始导出，请稍后重试。");
                return;
            }
            pending = call;
            Intent intent = new Intent(Intent.ACTION_CREATE_DOCUMENT)
                .addCategory(Intent.CATEGORY_OPENABLE)
                .setType("application/json")
                .putExtra(Intent.EXTRA_LOCAL_ONLY, true)
                .putExtra(Intent.EXTRA_TITLE, "baseball-academy-" + System.currentTimeMillis() + ".json");
            try {
                createDocument.launch(intent);
            } catch (RuntimeException unavailable) {
                pending = null;
                call.reject("当前环境无法打开系统文件选择器。");
            }
        });
    }

    private void onDocument(ActivityResult result) {
        PluginCall call = pending;
        if (call == null) return;
        if (result.getResultCode() == Activity.RESULT_CANCELED) {
            pending = null;
            call.resolve(new JSObject().put("status", "cancelled"));
            return;
        }
        Intent data = result.getData();
        Uri uri = data == null ? null : data.getData();
        if (result.getResultCode() != Activity.RESULT_OK || uri == null ||
            !ContentResolver.SCHEME_CONTENT.equals(uri.getScheme())) {
            pending = null;
            call.reject("请选择可写入的本地文档。");
            return;
        }
        execute(() -> {
            boolean verified;
            try {
                verified = DocumentsContract.isDocumentUri(getContext(), uri) &&
                    writeAndVerify(uri, call.getString("json").getBytes(StandardCharsets.UTF_8));
            } catch (IOException | RuntimeException failure) {
                verified = false;
            }
            final boolean saved = verified;
            getActivity().runOnUiThread(() -> {
                if (pending != call) return;
                pending = null;
                if (saved) call.resolve(new JSObject().put("status", "saved"));
                else call.reject("存档写入或读回核对失败，请更换本地位置重试。");
            });
        });
    }

    private boolean writeAndVerify(Uri uri, byte[] bytes) throws IOException {
        ContentResolver resolver = getContext().getContentResolver();
        try (OutputStream out = resolver.openOutputStream(uri, "wt")) {
            if (out == null) return false;
            out.write(bytes);
        }
        try (InputStream in = resolver.openInputStream(uri)) {
            if (in == null) return false;
            byte[] buffer = new byte[8192];
            int offset = 0;
            while (offset < bytes.length) {
                int count = in.read(buffer, 0, Math.min(buffer.length, bytes.length - offset));
                if (count <= 0) return false;
                for (int i = 0; i < count; i++) {
                    if (buffer[i] != bytes[offset++]) return false;
                }
            }
            return in.read() == -1;
        }
    }

    @PluginMethod
    public void exitTrial(PluginCall call) {
        getActivity().runOnUiThread(() -> {
            call.resolve();
            getActivity().finish();
        });
    }

    @Override
    protected void handleOnDestroy() {
        pending = null;
    }
}
