// DÁN CẤU HÌNH FIREBASE CỦA BẠN VÀO ĐÂY (xem README.md).
// Để trống databaseURL = chế độ chạy thử: chỉ đồng bộ giữa các tab trên CÙNG MỘT máy.
window.FIREBASE_CONFIG = {
  apiKey: "AIzaSyDnb5nagGqy01NjI9wmDOyTnM9jdWSTuUU",
  authDomain: "tmt-dao-vang-2026.firebaseapp.com",
  databaseURL: "https://tmt-dao-vang-2026-default-rtdb.asia-southeast1.firebasedatabase.app",
  projectId: "tmt-dao-vang-2026",
  appId: "1:714385624883:web:2ade6b972c8e3920d1b846"
};

window.RULES = {
  title: "TMT Be one - Beyond 2026",
  game: "Đào Vàng",
  dur: { ready: 3, mine: 20, topic: 3, bet: 12, answer: 15 }, // giây
  // tốc độ móc (số càng lớn càng nhanh): thả, kéo về không, kéo có vật, tốc độ đung đưa
  hook: { out: 950, back: 1300, pull: 800, swing: 2.4 },
  // mỏ vàng: độ sâu, khoảng trống dưới móc, số giây vàng mới mọc lại, số món ít nhất/nhiều nhất
  field: { depth: 720, gap: 170, respawn: 3.5, min: 12, max: 20 },
  maxMine: 1500,      // vàng tối đa đào được mỗi câu
  correct: 200,       // thưởng khi đúng (câu không cược)
  speed: 100,         // thưởng tốc độ tối đa
  betCount: 999,      // 999 = câu nào cũng được đặt cược
  bets: [0, 25, 50, 100]
};
