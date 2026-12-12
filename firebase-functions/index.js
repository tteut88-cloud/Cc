// 앱을 꺼 두어도 상대 휴대폰에 알림이 가도록 보내는 서버 코드 (Firebase Cloud Functions)
// 새 알림(notifs__…)이 저장되면 → 받는 사람의 휴대폰으로 푸시를 보냄
const functions = require('firebase-functions/v1');
const admin = require('firebase-admin');
admin.initializeApp();

const SUB = { mood: '오늘의 표정', memo: '메모', note: '메모', bucket: '버킷 리스트', date: '데이트 캘린더', rules: '규칙서', event: '공유 일정', access: '공유 일정', color: '공유 일정', deadline: '데드라인', photo: '공유 갤러리', poke: '콕 찌르기', sticker: '스티커' };
const kindOf = (n) => (n.alert ? 'sos' : n.type === 'note' || n.type === 'bucket' || n.type === 'rules' ? 'memo' : n.type === 'date' ? 'event' : ['access', 'color', 'deadline'].includes(n.type) ? 'event' : n.type);
function parts(n) {
  if (n.title) return { title: n.title, body: n.body || '' };
  const t = n.text || ''; const i = t.indexOf(': ');
  return i > 0 ? { title: t.slice(0, i), body: t.slice(i + 2) } : { title: t || 'nneow', body: SUB[n.type] || 'nneow' };
}

exports.pushNotif = functions.firestore.document('couples/{cid}/docs/{docId}').onCreate(async (snap, ctx) => {
  if (!ctx.params.docId.startsWith('notifs__')) return;
  let n; try { n = JSON.parse(snap.get('json')); } catch { return; }
  if (!n || !n.to || Date.now() - (n.at || 0) > 10 * 60e3) return; // 오래된 알림은 보내지 않음
  const couple = admin.firestore().collection('couples').doc(ctx.params.cid);
  // 받는 사람이 알림 설정에서 끈 종류면 보내지 않음
  const u = await couple.collection('docs').doc('users__' + n.to).get();
  let prefs = {}; try { prefs = JSON.parse(u.get('json')).notifPrefs || {}; } catch { /* 기본값: 모두 켬 */ }
  if (prefs[kindOf(n)] === false) return;
  const toks = await couple.collection('tokens').where('role', '==', n.to).get();
  const { title, body } = parts(n);
  await Promise.all(toks.docs.filter((d) => d.get('on') !== false && d.get('token')).map(async (d) => {
    try {
      await admin.messaging().send({
        token: d.get('token'),
        data: { id: String(n.id || ''), title: String(title).slice(0, 120), body: String(body).slice(0, 300) },
        webpush: { headers: { Urgency: 'high', TTL: '86400' } },
      });
    } catch (e) {
      if (/registration-token-not-registered|invalid-registration-token|invalid-argument/.test(e.code || '')) await d.ref.delete().catch(() => {});
    }
  }));
});
