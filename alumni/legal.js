// แสดงรหัสองค์กรที่ส่งมาทาง ?org= และส่งต่อไปยังลิงก์อีกหน้า
(function(){
  var o=(new URLSearchParams(location.search).get('org')||'').toUpperCase().replace(/[^A-Z0-9]/g,'').slice(0,12);
  if(!o)return;
  document.querySelectorAll('[data-org]').forEach(function(e){e.textContent=' ของ '+o});
  document.querySelectorAll('a[data-keep]').forEach(function(a){a.href=a.getAttribute('href')+'?org='+o});
})();
