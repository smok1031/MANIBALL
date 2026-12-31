// 예전 주소(smok1031.github.io/MANIBALL)에 두는 안내 페이지. 저장된 매니볼 로그인을 지우고 새 주소를 알린다
// 같은 주소를 쓰는 다른 페이지(합창단)의 저장값은 건드리지 않도록 매니볼 것만 이름을 정해 지운다
var KEY = "sb-malqxbxhamugceogxtpr-auth-token";
["", "-user", "-code-verifier"].forEach(function (x) { try { localStorage.removeItem(KEY + x); } catch (e) { /* 저장소를 못 씀 */ } });
["mb-team", "mb-dev"].forEach(function (k) { try { localStorage.removeItem(k); } catch (e) { /* 저장소를 못 씀 */ } });
["mb-kakao", "mb-next"].forEach(function (k) { try { sessionStorage.removeItem(k); } catch (e) { /* 저장소를 못 씀 */ } });
// 받은 경기 링크나 초대 링크로 들어왔으면 새 주소의 같은 링크로 잇는다
var m = location.pathname.match(/^\/MANIBALL\/([gj]\/[A-Za-z0-9]{10,40})\/?$/);
if (m) document.getElementById("go").href = "https://fcsoccer.github.io/" + m[1];
