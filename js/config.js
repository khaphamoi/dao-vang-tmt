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
  maxMine: 1500,      // vàng tối đa đào được mỗi câu
  correct: 200,       // thưởng khi đúng (câu không cược)
  speed: 100,         // thưởng tốc độ tối đa
  betCount: 4,        // số câu có đặt cược (gồm câu cuối)
  bets: [0, 25, 50, 100]
};
