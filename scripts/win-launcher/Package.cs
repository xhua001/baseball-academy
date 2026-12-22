using System;
using System.Runtime.InteropServices;
using System.IO;
using System.ComponentModel;

// Build-time authoring only. The MSI contains one data cabinet and standard installer actions.
public static class BaseballPackage
{
    [DllImport("msi.dll",CharSet=CharSet.Unicode)] static extern int MsiOpenDatabase(string name,IntPtr mode,out uint db);
    [DllImport("msi.dll",CharSet=CharSet.Unicode)] static extern int MsiDatabaseImport(uint db,string path,string file);
    [DllImport("msi.dll",CharSet=CharSet.Unicode)] static extern int MsiGetSummaryInformation(uint db,string path,uint count,out uint summary);
    [DllImport("msi.dll",CharSet=CharSet.Unicode)] static extern int MsiSummaryInfoSetProperty(uint summary,uint property,uint type,int number,IntPtr time,string text);
    [DllImport("msi.dll")] static extern int MsiSummaryInfoPersist(uint summary);
    [DllImport("msi.dll",CharSet=CharSet.Unicode)] static extern int MsiDatabaseOpenView(uint db,string query,out uint view);
    [DllImport("msi.dll")] static extern uint MsiCreateRecord(uint count);
    [DllImport("msi.dll",CharSet=CharSet.Unicode)] static extern int MsiRecordSetStream(uint record,uint field,string path);
    [DllImport("msi.dll")] static extern int MsiViewExecute(uint view,uint record);
    [DllImport("msi.dll")] static extern int MsiDatabaseCommit(uint db);
    [DllImport("msi.dll")] static extern int MsiCloseHandle(uint handle);

    static void Check(int status,string step)
    {
        if (status!=0) throw new IOException(step+" ("+status+"): "+new Win32Exception(status).Message);
    }

    public static void Build(string dir)
    {
        uint db=0,summary=0,view=0,row=0;
        try
        {
            Check(MsiOpenDatabase(Path.Combine(dir,"Baseball.msi"),new IntPtr(3),out db),"Open");
            Check(MsiGetSummaryInformation(db,null,12,out summary),"Summary");
            string[] text = {null,null,"Installation Database","Baseball Academy","Baseball Academy",
                null,null,"Intel;1033",null,Guid.NewGuid().ToString("B").ToUpperInvariant()};
            for (uint i=2; i<text.Length; i++)
                if(text[i]!=null) Check(MsiSummaryInfoSetProperty(summary,i,30,0,IntPtr.Zero,text[i]),"Text "+i);
            Check(MsiSummaryInfoSetProperty(summary,14,3,200,IntPtr.Zero,null),"Engine");
            Check(MsiSummaryInfoSetProperty(summary,15,3,10,IntPtr.Zero,null),"Package flags");
            Check(MsiSummaryInfoPersist(summary),"Persist");
            foreach (string table in Directory.GetFiles(dir,"*.idt"))
                Check(MsiDatabaseImport(db,dir,Path.GetFileName(table)),table);
            Check(MsiDatabaseOpenView(db,"INSERT INTO `_Streams` (`Name`, `Data`) VALUES ('Game.cab', ?)",out view),"Media view");
            row=MsiCreateRecord(1);
            Check(MsiRecordSetStream(row,1,Path.Combine(dir,"Game.cab")),"Media stream");
            Check(MsiViewExecute(view,row),"Media import");
            Check(MsiDatabaseCommit(db),"Commit");
        }
        finally
        {
            foreach(uint handle in new[]{row,view,summary,db}) if(handle!=0) MsiCloseHandle(handle);
        }
    }
}
