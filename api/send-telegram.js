// api/send-telegram.js
export default async function handler(req, res) {
  // 1. ตรวจสอบว่าต้องส่งมาด้วยวิธี POST เท่านั้น
  if (req.method !== 'POST') {
    return res.status(405).json({ success: false, message: 'Method Not Allowed' });
  }

  // 2. ดึงข้อความจากหน้าบ้านที่ส่งมา
  const { message } = req.body;
  if (!message) {
    return res.status(400).json({ success: false, message: 'กรุณาระบุข้อความ (message)' });
  }

  // 3. ดึงค่า Token และ Chat ID จากตัวแปรระบบ (Environment Variables) บน Vercel
  const BOT_TOKEN = process.env.TELEGRAM_BOT_TOKEN;
  const CHAT_ID = process.env.TELEGRAM_CHAT_ID;

  try {
    // 4. ยิงข้อมูลต่อไปยังเซิร์ฟเวอร์ของ Telegram
    const telegramUrl = `https://api.telegram.org/bot${BOT_TOKEN}/sendMessage`;
    const response = await fetch(telegramUrl, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        chat_id: CHAT_ID,
        text: message,
        parse_mode: 'HTML' // รองรับการจัดตัวหนา/ตัวเอียงใน Telegram
      })
    });

    const data = await response.json();

    if (data.ok) {
      return res.status(200).json({ success: true, message: 'ส่งการแจ้งเตือนสำเร็จ' });
    } else {
      return res.status(500).json({ success: false, message: data.description });
    }
  } catch (error) {
    return res.status(500).json({ success: false, message: error.message });
  }
}