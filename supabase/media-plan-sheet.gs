/**
 * Codera Media Plan → Google Sheet ฟีดแบ็คของแบรนด์ (1 ชีตต่อ 1 แบรนด์ มีคอลัมน์เดือนไว้กรอง)
 * ติดตั้ง: เปิดชีต > ส่วนขยาย > Apps Script > วางไฟล์นี้ > ใส่ SECRET > ทำให้ใช้งานได้ > เว็บแอป
 *   ดำเนินการในฐานะ: ฉัน · ผู้มีสิทธิ์เข้าถึง: ทุกคน  แล้วส่ง URL ของเว็บแอปให้ทีม
 */
var SECRET = 'ใส่รหัสที่ทีมให้';
var TAB = 'ฟีดแบ็ค';
var HEAD = ['เวลา', 'เดือน', 'รหัสโพสต์', 'หัวข้อ', 'ผลตรวจ', 'ฟีดแบ็ค', 'ผู้ตรวจ', 'สถานะแก้ไข', 'หมายเหตุทีม', 'เวลาแก้', 'id'];
var ACT = { approved: 'อนุมัติ', changes: 'ขอแก้ไข', fixed: 'ทีมแก้แล้ว', comment: 'ความเห็น' };

function sheet_() {
  var ss = SpreadsheetApp.getActiveSpreadsheet();
  var sh = ss.getSheetByName(TAB) || ss.insertSheet(TAB, 0);
  if (sh.getLastRow() === 0) {
    sh.appendRow(HEAD);
    sh.setFrozenRows(1);
    sh.getRange(1, 1, 1, HEAD.length).setFontWeight('bold').setBackground('#141414').setFontColor('#ffffff');
    sh.setColumnWidth(4, 260); sh.setColumnWidth(6, 360); sh.setColumnWidth(9, 260);
    sh.getRange('F:F').setWrap(true); sh.getRange('I:I').setWrap(true);
    var rule = function (t, c) { return SpreadsheetApp.newConditionalFormatRule().whenTextEqualTo(t).setBackground(c).setRanges([sh.getRange('H2:H')]).build(); };
    sh.setConditionalFormatRules([rule('รอแก้', '#FBEEF2'), rule('แก้แล้ว รอตรวจ', '#FFF4E0'), rule('ปิดแล้ว', '#F3FBE6')]);
    sh.getRange(1, 1, 1, HEAD.length).createFilter();
  }
  return sh;
}

function doPost(e) {
  var d = JSON.parse(e.postData.contents);
  if (d.secret !== SECRET) return ContentService.createTextOutput('forbidden');
  var lock = LockService.getScriptLock(); lock.waitLock(20000);
  try {
    var sh = sheet_(), rows = sh.getLastRow() > 1 ? sh.getRange(2, 1, sh.getLastRow() - 1, HEAD.length).getValues() : [];
    var openRows = []; // แถวขอแก้ของโพสต์นี้ที่ยังไม่ปิด
    rows.forEach(function (r, i) { if (String(r[1]) === d.month && r[2] === d.post && r[4] === ACT.changes && r[7] !== 'ปิดแล้ว') openRows.push(i + 2); });
    if (d.action === 'fixed') {
      if (openRows.length) {
        var n = openRows[openRows.length - 1];
        sh.getRange(n, 8, 1, 3).setValues([['แก้แล้ว รอตรวจ', d.feedback || '', d.at]]);
      } else {
        sh.appendRow([d.at, "'" + d.month, d.post, d.title, ACT.fixed, '', d.by, 'แก้แล้ว รอตรวจ', d.feedback || '', d.at, d.id]);
      }
    } else if (d.action === 'approved') {
      openRows.forEach(function (n) { sh.getRange(n, 8).setValue('ปิดแล้ว'); });
      sh.appendRow([d.at, "'" + d.month, d.post, d.title, ACT.approved, d.feedback || '', d.by, 'ปิดแล้ว', '', '', d.id]);
    } else {
      sh.appendRow([d.at, "'" + d.month, d.post, d.title, ACT[d.action] || d.action, d.feedback || '', d.by, d.action === 'changes' ? 'รอแก้' : '', '', '', d.id]);
    }
  } finally { lock.releaseLock(); }
  return ContentService.createTextOutput('ok');
}
