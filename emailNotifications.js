// emailNotifications.js
const nodemailer = require("nodemailer");
const fs = require("fs");
const path = require("path");

// Sử dụng transporter đã có
const transporter = nodemailer.createTransport({
    service: "gmail",
    auth: {
        user: "ete16.01k70.hust@gmail.com",
        pass: "djfp hsfr hsan tnlt"
    }
});

const ACCOUNTS_PATH = path.join(__dirname, 'accounts.json');

// Lấy danh sách email của tất cả users
function getAllUserEmails(excludeEmail = null) {
    try {
        const accounts = JSON.parse(fs.readFileSync(ACCOUNTS_PATH, 'utf8'));
        return accounts
            .filter(acc => 
                acc.email && 
                acc.email !== excludeEmail &&
                acc.emailNotifications !== false  // ← Chỉ gửi cho user bật thông báo
            )
            .map(acc => acc.email);
    } catch (e) {
        console.error('Error reading accounts:', e);
        return [];
    }
}

// Template email cho assignment mới
async function notifyNewAssignment(assignment, creatorName) {
    const emails = getAllUserEmails();
    if (!emails.length) return;

    const deadline = new Date(assignment.deadline).toLocaleString('vi-VN');
    const start = assignment.start ? new Date(assignment.start).toLocaleString('vi-VN') : 'Ngay bây giờ';

    const mailOptions = {
        from: 'ETE System <ete16.01k70.hust@gmail.com>',
        to: emails.join(','),
        subject: `📝 Công việc mới: ${assignment.title}`,
        html: `
            <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto;">
                <h2 style="color: #4A5AFE;">📝 Công việc mới được tạo</h2>
                <div style="background: #f5f7fa; padding: 20px; border-radius: 8px; margin: 20px 0;">
                    <h3 style="margin-top: 0; color: #333;">${assignment.title}</h3>
                    <p style="color: #666; line-height: 1.6;">${assignment.content || ''}</p>
                    <hr style="border: none; border-top: 1px solid #e0e0e0; margin: 15px 0;">
                    <p style="margin: 5px 0;"><strong>Bắt đầu:</strong> ${start}</p>
                    <p style="margin: 5px 0;"><strong>Hạn nộp:</strong> <span style="color: #ef4444; font-weight: bold;">${deadline}</span></p>
                    <p style="margin: 5px 0;"><strong>Người tạo:</strong> ${creatorName}</p>
                </div>
                <a href="http://localhost:3000/assignments.html" 
                   style="display: inline-block; background: #4A5AFE; color: white; padding: 12px 24px; 
                          text-decoration: none; border-radius: 6px; font-weight: bold;">
                    Xem chi tiết
                </a>
                <p style="margin-top: 20px; color: #888; font-size: 12px;">
                    Email này được gửi tự động từ hệ thống ET-E16 Connect
                </p>
            </div>
        `
    };

    try {
        await transporter.sendMail(mailOptions);
        console.log(`✅ Sent assignment notification to ${emails.length} users`);
    } catch (error) {
        console.error('❌ Error sending assignment notification:', error);
    }
}

// Template email cho notification mới
async function notifyNewNotification(notification) {
    const emails = getAllUserEmails();
    if (!emails.length) return;

    const filesHtml = notification.files && notification.files.length > 0
        ? `<p><strong>📎 File đính kèm:</strong> ${notification.files.length} file</p>`
        : '';

    const mailOptions = {
        from: 'ETE System <ete16.01k70.hust@gmail.com>',
        to: emails.join(','),
        subject: `📢 Thông báo mới: ${notification.title}`,
        html: `
            <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto;">
                <h2 style="color: #4A5AFE;">📢 Thông báo mới từ lớp</h2>
                <div style="background: #f5f7fa; padding: 20px; border-radius: 8px; margin: 20px 0;">
                    <h3 style="margin-top: 0; color: #333;">${notification.title}</h3>
                    <p style="color: #666; line-height: 1.6; white-space: pre-wrap;">${notification.content}</p>
                    ${filesHtml}
                    <hr style="border: none; border-top: 1px solid #e0e0e0; margin: 15px 0;">
                    <p style="margin: 5px 0; color: #888;"><strong>Người đăng:</strong> ${notification.author}</p>
                    <p style="margin: 5px 0; color: #888;"><strong>Thời gian:</strong> ${notification.time}</p>
                </div>
                <a href="http://localhost:3000/home.html" 
                   style="display: inline-block; background: #4A5AFE; color: white; padding: 12px 24px; 
                          text-decoration: none; border-radius: 6px; font-weight: bold;">
                    Xem chi tiết
                </a>
                <p style="margin-top: 20px; color: #888; font-size: 12px;">
                    Email này được gửi tự động từ hệ thống ET-E16 Connect
                </p>
            </div>
        `
    };

    try {
        await transporter.sendMail(mailOptions);
        console.log(`✅ Sent notification to ${emails.length} users`);
    } catch (error) {
        console.error('❌ Error sending notification:', error);
    }
}

// Template email cho comment mới trên bài viết của user
async function notifyNewComment(post, comment, postOwnerEmail) {
    if (!postOwnerEmail || postOwnerEmail === comment.authorEmail) return;

    const mailOptions = {
        from: 'ETE System <ete16.01k70.hust@gmail.com>',
        to: postOwnerEmail,
        subject: `💬 ${comment.authorName} đã bình luận vào bài viết của bạn`,
        html: `
            <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto;">
                <h2 style="color: #4A5AFE;">💬 Bình luận mới</h2>
                <p style="color: #666;"><strong>${comment.authorName}</strong> đã bình luận vào bài viết của bạn:</p>
                
                <div style="background: #f5f7fa; padding: 15px; border-radius: 8px; margin: 15px 0; border-left: 4px solid #4A5AFE;">
                    <p style="color: #333; margin: 0; line-height: 1.6;">${comment.content}</p>
                    <p style="color: #888; font-size: 12px; margin: 10px 0 0 0;">
                        ${new Date(comment.createdAt).toLocaleString('vi-VN')}
                    </p>
                </div>

                <div style="background: #fff; padding: 15px; border-radius: 8px; border: 1px solid #e0e0e0; margin: 15px 0;">
                    <p style="color: #888; font-size: 13px; margin: 0 0 8px 0;">Bài viết gốc của bạn:</p>
                    <p style="color: #333; margin: 0; line-height: 1.6;">${post.content.substring(0, 150)}${post.content.length > 150 ? '...' : ''}</p>
                </div>

                <a href="http://localhost:3000/qna.html" 
                   style="display: inline-block; background: #4A5AFE; color: white; padding: 12px 24px; 
                          text-decoration: none; border-radius: 6px; font-weight: bold;">
                    Xem và trả lời
                </a>
                <p style="margin-top: 20px; color: #888; font-size: 12px;">
                    Email này được gửi tự động từ hệ thống ET-E16 Connect
                </p>
            </div>
        `
    };

    try {
        await transporter.sendMail(mailOptions);
        console.log(`✅ Sent comment notification to ${postOwnerEmail}`);
    } catch (error) {
        console.error('❌ Error sending comment notification:', error);
    }
}

// Template email cho like mới trên bài viết
async function notifyNewLike(post, likerName, likerEmail, postOwnerEmail) {
    if (!postOwnerEmail || postOwnerEmail === likerEmail) return;

    const mailOptions = {
        from: 'ETE System <ete16.01k70.hust@gmail.com>',
        to: postOwnerEmail,
        subject: `👍 ${likerName} đã thích bài viết của bạn`,
        html: `
            <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto;">
                <h2 style="color: #4A5AFE;">👍 Lượt thích mới</h2>
                <p style="color: #666;"><strong>${likerName}</strong> đã thích bài viết của bạn!</p>
                
                <div style="background: #fff; padding: 15px; border-radius: 8px; border: 1px solid #e0e0e0; margin: 15px 0;">
                    <p style="color: #333; margin: 0; line-height: 1.6;">${post.content.substring(0, 200)}${post.content.length > 200 ? '...' : ''}</p>
                </div>

                <a href="http://localhost:3000/qna.html" 
                   style="display: inline-block; background: #4A5AFE; color: white; padding: 12px 24px; 
                          text-decoration: none; border-radius: 6px; font-weight: bold;">
                    Xem bài viết
                </a>
                <p style="margin-top: 20px; color: #888; font-size: 12px;">
                    Email này được gửi tự động từ hệ thống ET-E16 Connect
                </p>
            </div>
        `
    };

    try {
        await transporter.sendMail(mailOptions);
        console.log(`✅ Sent like notification to ${postOwnerEmail}`);
    } catch (error) {
        console.error('❌ Error sending like notification:', error);
    }
}

module.exports = {
    notifyNewAssignment,
    notifyNewNotification,
    notifyNewComment,
    notifyNewLike
};