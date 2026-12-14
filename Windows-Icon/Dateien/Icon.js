// StockAnalyzer shortcut icons for the current Windows user.
// Runs offline via cscript. Only IconLocation is assigned on existing shortcuts.
(function () {
    var fs = new ActiveXObject("Scripting.FileSystemObject");
    var shell = new ActiveXObject("WScript.Shell");
    var mode = WScript.Arguments.length === 1 ? String(WScript.Arguments.Item(0)) : "";
    var restore = mode === "restore";
    var source = fs.BuildPath(fs.GetParentFolderName(WScript.ScriptFullName), "StockAnalyzer.ico");
    var local = shell.ExpandEnvironmentStrings("%LOCALAPPDATA%");
    var storage = fs.BuildPath(local, "StockAnalyzer-Icon");
    var installed = fs.BuildPath(storage, "StockAnalyzer-b3d9549.ico");
    var iconSize = 48761;
    var matched = 0, changed = 0, skipped = 0, errors = 0;

    function log(s) { WScript.Echo(s); }
    function fail(s) { throw new Error(s); }
    function same(a, b) { return String(a).toLowerCase() === String(b).toLowerCase(); }
    function iconKey(s) {
        return String(s).replace(/^\s+|\s+$/g, "").replace(/,\s*0$/, "").replace(/^"(.*)"$/, "$1").toLowerCase();
    }
    function checkFolder(dir) {
        if (!fs.FolderExists(dir)) { fs.CreateFolder(dir); }
        if (fs.GetFolder(dir).Attributes & 1024) { fail("Unerwartete Ordnerumleitung im Symbolordner."); }
    }
    function ensureIcon() {
        checkFolder(storage);
        if (!fs.FileExists(installed)) {
            if (!fs.FileExists(source) || Number(fs.GetFile(source).Size) !== iconSize) {
                fail("StockAnalyzer.ico fehlt oder ist unvollstaendig. Bitte das ganze ZIP entpacken.");
            }
            fs.CopyFile(source, installed, false);
        }
        var file = fs.GetFile(installed);
        if ((file.Attributes & 1024) || Number(file.Size) !== iconSize) {
            fail("Die vorhandene Symboldatei kann nicht sicher verwendet werden.");
        }
    }
    function readRecord(path, linkPath, target) {
        var file = fs.GetFile(path);
        if ((file.Attributes & 1024) || file.Size > 32768) { fail("Ungueltige Sicherung."); }
        var stream = fs.OpenTextFile(path, 1, false, -1);
        var lines;
        try { lines = stream.ReadAll().split("\r\n"); }
        finally { stream.Close(); }
        if (lines.length !== 3 || !same(lines[0], linkPath) || !same(lines[1], target)) {
            fail("Die Sicherung gehoert zu einer anderen Verknuepfung.");
        }
        return lines[2];
    }
    function saveRecord(path, linkPath, target, original) {
        if (/[\r\n]/.test(linkPath + target + original)) { fail("Ungueltige Verknuepfung."); }
        var stream = fs.CreateTextFile(path, false, true);
        try { stream.Write(linkPath + "\r\n" + target + "\r\n" + original); }
        finally { stream.Close(); }
        if (readRecord(path, linkPath, target) !== original) { fail("Sicherung nicht lesbar."); }
    }
    function setIcon(linkPath, link, next) {
        var target = link.TargetPath, args = link.Arguments, old = link.IconLocation;
        if (!fs.FileExists(linkPath)) { fail("Verknuepfung nicht mehr vorhanden."); }
        link.IconLocation = next;
        link.Save();
        var result = shell.CreateShortcut(linkPath);
        if (!same(result.TargetPath, target) || result.Arguments !== args || iconKey(result.IconLocation) !== iconKey(next)) {
            if (same(result.TargetPath, target) && result.Arguments === args && iconKey(result.IconLocation) !== iconKey(old)) {
                result.IconLocation = old;
                result.Save();
            }
            fail("Windows hat die Aenderung nicht bestaetigt.");
        }
    }
    function update(file, area) {
        var path = file.Path;
        if (file.Attributes & 1024) { return; }
        var link = shell.CreateShortcut(path);
        var target = String(link.TargetPath);
        if (!/^[a-z]:\\/i.test(target) || !/^stock[ _-]*analy[sz]er(?:[ _-]*pro)?\.exe$/i.test(fs.GetFileName(target))) { return; }
        if (!restore && !fs.FileExists(target)) { return; }
        matched++;
        var current = String(link.IconLocation), ours = iconKey(current) === iconKey(installed);
        var record = fs.BuildPath(storage, area + "-" + file.Name + ".txt");
        if (restore) {
            if (!ours) { skipped++; return; }
            if (!fs.FolderExists(storage) || !fs.FileExists(record)) { fail("Keine passende Sicherung vorhanden."); }
            checkFolder(storage);
            var prior = readRecord(record, path, target);
            setIcon(path, link, prior || ",0");
        } else {
            ensureIcon();
            if (ours) { skipped++; return; }
            if (fs.FileExists(record)) {
                if (iconKey(readRecord(record, path, target)) !== iconKey(current)) {
                    fail("Das Symbol wurde inzwischen geaendert. Diese Verknuepfung bleibt unveraendert.");
                }
            } else {
                saveRecord(record, path, target, current);
            }
            setIcon(path, link, installed + ",0");
        }
        changed++;
        log("  OK  " + path);
    }
    function scan(dir, area) {
        if (!dir || !/^[a-z]:\\/i.test(dir) || !fs.FolderExists(dir)) { return; }
        var files = new Enumerator(fs.GetFolder(dir).Files);
        for (; !files.atEnd(); files.moveNext()) {
            var file = files.item();
            if (!/^stock[ _-]*analy[sz]er.*\.lnk$/i.test(file.Name)) { continue; }
            try { update(file, area); }
            catch (e) { errors++; log("  Hinweis zu " + file.Name + " - " + (e.description || e.message)); }
        }
    }
    function visit(dir, area) {
        try { scan(dir, area); }
        catch (e) { errors++; log("  " + area + " - " + (e.description || e.message)); }
    }
    try {
        if (mode !== "install" && !restore) { fail("Bitte eine der beiden CMD-Dateien starten."); }
        if (!/^[a-z]:\\/i.test(local)) { fail("Lokaler Benutzerordner nicht verfuegbar."); }
        var desktop = shell.SpecialFolders.Item("Desktop");
        var programs = shell.SpecialFolders.Item("Programs");
        visit(desktop, "Desktop");
        visit(programs, "Startmenue");
        if (programs) {
            visit(fs.BuildPath(programs, "StockAnalyzer"), "Gruppe");
            visit(fs.BuildPath(programs, "StockAnalyzer Pro"), "Gruppe-Pro");
        }
        visit(shell.ExpandEnvironmentStrings("%APPDATA%\\Microsoft\\Internet Explorer\\Quick Launch\\User Pinned\\TaskBar"), "Taskleiste");
        log("");
        if (!matched) {
            log("Keine passende StockAnalyzer-Verknuepfung gefunden.");
            log("Das Symbol kannst du auch manuell setzen. Siehe Anleitung.txt.");
        } else {
            log((restore ? "Wiederhergestellt" : "Aktualisiert") + " - " + changed + "   Unveraendert - " + skipped);
            if (changed) { log("Falls noetig, den Desktop mit F5 aktualisieren."); }
        }
        if (errors) { log("Hinweise - " + errors + ". Siehe Meldungen oben."); }
        WScript.Quit(errors ? 1 : (matched ? 0 : 2));
    } catch (e) {
        log("Abbruch - " + (e.description || e.message));
        WScript.Quit(1);
    }
}());
