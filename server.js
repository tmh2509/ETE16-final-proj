// server.js (FULL) - includes student creation + account password change
const fs = require("fs");
const express = require('express');
const app = express();
const path = require('path');
const nodemailer = require("nodemailer");
const multer = require("multer");
const session = require('express-session');
require('dotenv').config();
const REMINDERS_PATH = path.join(__dirname, 'assignments.json');

// Session configuration
app.use(session({
  secret: 'secret',
  resave: false,
  saveUninitialized: false,
  cookie: {
    maxAge: null // mặc định: session cookie
  }
}));
// Thêm sau các require hiện tại
const { 
    notifyNewAssignment, 
    notifyNewNotification, 
    notifyNewComment, 
    notifyNewLike 
} = require('./emailNotifications');

const RESET_TOKEN_PATH = path.join(__dirname, 'resetTokens.json');

function loadResetTokens() {
  try {
    return JSON.parse(fs.readFileSync(RESET_TOKEN_PATH, 'utf8'));
  } catch {
    return {};
  }
}

function saveResetTokens(data) {
  fs.writeFileSync(RESET_TOKEN_PATH, JSON.stringify(data, null, 2));
}

// --- CẤU HÌNH GROQ AI  ---
const Groq = require("groq-sdk");
let groq = null;

if (process.env.GROQ_API_KEY) {
    groq = new Groq({ apiKey: process.env.GROQ_API_KEY });
    console.log("✅ Chatbot: Đã kết nối với Groq AI (Model: model: \"llama-3.3-70b-versatile\",)");
} else {
    console.error("❌ LỖI: Chưa có GROQ_API_KEY trong file .env");
}

// Create uploads directory if it doesn't exist
if (!fs.existsSync('uploads')) {
    fs.mkdirSync('uploads');
}

// Multer configuration for file uploads
const storage = multer.diskStorage({
    destination: function (req, file, cb) {
        cb(null, "uploads/");
    },
    filename: function (req, file, cb) {
        const uniqueName = Date.now() + "-" + file.originalname;
        cb(null, uniqueName);
    }
});

// allow up to 200MB per file (we validate total size server-side)
const upload = multer({
  storage,
  limits: { fileSize: 200 * 1024 * 1024 } // 200MB per file
});

// Nodemailer configuration (keep as-is from your project)
const transporter = nodemailer.createTransport({
    service: "gmail",
    auth: {
        user: "ete16.01k70.hust@gmail.com",
        pass: "djfp hsfr hsan tnlt"
    }
});


app.use(express.json());
app.use(express.urlencoded({ extended: true }));
app.use(express.static('public'));
app.use('/uploads', express.static('uploads'));

// ================== DATA FILE PATHS ==================

const ACCOUNTS_PATH = path.join(__dirname, 'accounts.json');
const STUDENTS_PATH = path.join(__dirname, 'students.json');
const NOTIFICATIONS_PATH = path.join(__dirname, 'notifications.json');
const ASSIGNMENTS_PATH = path.join(__dirname, 'assignments.json');
const STATUS_PATH = path.join(__dirname, 'assignmentStatus.json');
const QNA_PATH = path.join(__dirname, 'qna_posts.json');

// ================== ACCOUNTS ==================

let accounts = [];

function loadAccounts() {
    try {
        const data = fs.readFileSync(ACCOUNTS_PATH, "utf8");
        accounts = JSON.parse(data);
        console.log("📥 Loaded accounts from file");
    } catch (err) {
        console.log("⚠ Creating default admin account");
        accounts = [
            {
                email: "tho.nc202514611@sis.hust.edu.vn",
                password: "202514611",
                role: "admin",
                name: "Nguyễn Cảnh Thọ",
                mssv: "202514611"
            }
        ];
        saveAccounts();
    }
}

function saveAccounts() {
    fs.writeFileSync(ACCOUNTS_PATH, JSON.stringify(accounts, null, 2));
}

loadAccounts();

// ================== STUDENTS (persistence + helpers) ==================

let students = [];

function loadStudents(){
  try {
    const data = fs.readFileSync(STUDENTS_PATH, "utf8");
    students = JSON.parse(data);
    console.log('📥 Loaded students from file');
  } catch(e){
    console.log('⚠ No students file. Creating default list.');
    students = [
      { name: "Nguyễn Cảnh Thọ", mssv: "202514611", email: "Tho.NC2514611@sis.hust.edu.vn" }
    ];
    fs.writeFileSync(STUDENTS_PATH, JSON.stringify(students, null, 2));
  }
}
function saveStudents(){
  fs.writeFileSync(STUDENTS_PATH, JSON.stringify(students, null, 2));
}
loadStudents();

// ================== NOTIFICATIONS ==================

let notifications = [];

function loadNotifications() {
    try {
        const data = fs.readFileSync(NOTIFICATIONS_PATH, "utf8");
        notifications = JSON.parse(data);
        console.log("📥 Loaded notifications from file");
    } catch (err) {
        console.log("⚠ Creating new notifications file");
        notifications = [];
        fs.writeFileSync(NOTIFICATIONS_PATH, JSON.stringify([], null, 2));
    }
}

function saveNotifications() {
    fs.writeFileSync(NOTIFICATIONS_PATH, JSON.stringify(notifications, null, 2));
}

loadNotifications();

// ================== ASSIGNMENTS ==================

let assignments = [];

function loadAssignments() {
    try {
        const data = fs.readFileSync(ASSIGNMENTS_PATH, "utf8");
        assignments = JSON.parse(data);
        console.log("Loaded assignments");
    } catch (err) {
        console.log("No assignments file found. Creating new one.");
        assignments = [];
        fs.writeFileSync(ASSIGNMENTS_PATH, JSON.stringify(assignments, null, 2));
    }
}

loadAssignments();

// ================== Q&A POSTS ==================

let qnaPosts = [];

function loadQnAPosts() {
    try {
        const data = fs.readFileSync(QNA_PATH, "utf8");
        qnaPosts = JSON.parse(data);
        console.log("📥 Loaded Q&A posts from file");
    } catch (err) {
        console.log("⚠ Creating new Q&A posts file");
        qnaPosts = [];
        fs.writeFileSync(QNA_PATH, JSON.stringify([], null, 2));
    }
}

function saveQnAPosts() {
    fs.writeFileSync(QNA_PATH, JSON.stringify(qnaPosts, null, 2));
}

loadQnAPosts();

// ================== MIDDLEWARE ==================

// Check if user is logged in
function isAuthenticated(req, res, next) {
    if (req.session.user) {
        next();
    } else {
        res.status(401).json({ message: "Unauthorized - Please login" });
    }
}
function requireLoginPage(req, res, next) {
  if (req.session.user) {
    return next();
  }
  return res.redirect('/');
}
const requireLogin = isAuthenticated;

// Check if user is admin
function isAdmin(req, res, next) {
    if (req.session.user && req.session.user.role === 'admin') {
        next();
    } else {
        res.status(403).json({ message: "Forbidden - Admin only" });
    }
}

// ================== STATIC FILE ROUTES ==================

app.get('/home.html', requireLoginPage, (req, res) => {
    res.sendFile(path.join(__dirname, 'views/home.html'));
});

app.get('/qna.html', requireLoginPage, (req, res) => {
    res.sendFile(path.join(__dirname, 'views/qna.html'));
});

app.get('/members.html', requireLoginPage, (req, res) => {
    res.sendFile(path.join(__dirname, 'views/members.html'));
});

app.get('/forgot.html', (req, res) => {
    res.sendFile(path.join(__dirname, 'views/forgot.html'));
});

app.get('/assignments.html', requireLoginPage, (req, res) => {
    res.sendFile(path.join(__dirname, 'views/assignments.html'));
});

app.get('/', (req, res) => {
    res.sendFile(path.join(__dirname, 'views/login.html'));
});

app.get('/reset.html', (req, res) => {
  res.sendFile(path.join(__dirname, 'views/reset.html'));
});

// ================== AUTH ==================

// LOGIN
app.post('/login', (req, res) => {
    const { username, password, remember } = req.body; // ← THÊM remember

    const user = accounts.find(
        u => u.email === username && u.password === password
    );

    if (!user) {
        return res.status(401).json({ message: "Login failed" });
    }

    req.session.user = {
        email: user.email,
        role: user.role,
        name: user.name,
        mssv: user.mssv
    };

    // ====== ĐÂY LÀ PHẦN GHI NHỚ ĐĂNG NHẬP ======
    if (remember === true) {
        // 7 ngày
        req.session.cookie.maxAge = 7 * 24 * 60 * 60 * 1000;
    } else {
        // session cookie (đóng trình duyệt là logout)
        req.session.cookie.expires = false;
    }
    // =========================================

    res.status(200).json({
        message: "Login successfully",
        user: req.session.user
    });
});


// GET CURRENT USER
app.get('/api/current-user', isAuthenticated, (req, res) => {
    res.json(req.session.user);
});

// LOGOUT
app.post('/logout', (req, res) => {
    req.session.destroy((err) => {
        if (err) {
            return res.status(500).json({ message: "Logout failed" });
        }
        res.json({ message: "Logged out successfully" });
    });
});

// FORGOT PASSWORD (kept as in original)
const crypto = require('crypto');

app.post('/forgot', async (req, res) => {
  const { msv, mailsv } = req.body;

  const account = accounts.find(
    a =>
      a.mssv === String(msv).trim() &&
      a.email.toLowerCase() === String(mailsv).trim().toLowerCase()
  );

  if (!account) {
    return res.status(404).json({ message: 'Thông tin không chính xác' });
  }

  const token = crypto.randomBytes(32).toString('hex');
  const expiresAt = Date.now() + 15 * 60 * 1000; // 15 phút

  const tokens = loadResetTokens();
  tokens[token] = {
    email: account.email,
    expiresAt
  };
  saveResetTokens(tokens);

  const resetLink = `http://localhost:3000/reset.html?token=${token}`;

  try {
    await transporter.sendMail({
      from: 'ETE System <ete16.01k70.hust@gmail.com>',
      to: account.email,
      subject: 'Đặt lại mật khẩu',
      html: `
        <h2>Đặt lại mật khẩu</h2>
        <p>Xin chào <b>${account.name}</b>,</p>
        <p>Nhấn vào link dưới đây để đặt lại mật khẩu (hiệu lực 15 phút):</p>
        <p><a href="${resetLink}">${resetLink}</a></p>
        <p>Nếu bạn không yêu cầu, hãy bỏ qua email này.</p>
      `
    });

    res.json({ message: 'Đã gửi link đặt lại mật khẩu vào email của bạn' });
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: 'Không gửi được email' });
  }
});
// ================== ACCOUNTS (admin endpoints) ==================

// Get all accounts (safe)
app.get('/api/accounts', isAuthenticated, isAdmin, (req, res) => {
    const safeAccounts = accounts.map(acc => ({
        email: acc.email,
        role: acc.role,
        name: acc.name,
        mssv: acc.mssv
    }));
    res.json(safeAccounts);
});

// Create new account (admin)
app.post('/api/accounts', isAuthenticated, isAdmin, (req, res) => {
    const { email, password, role, name, mssv } = req.body;

    if (!email || !password || !role || !name || !mssv) {
        return res.status(400).json({ message: "Thiếu thông tin" });
    }

    if (accounts.find(acc => acc.email === email)) {
        return res.status(400).json({ message: "Tài khoản đã tồn tại" });
    }

    const student = students.find(s => s.email === email);
    if (!student) {
        return res.status(400).json({ message: "Sinh viên không tồn tại trong danh sách" });
    }

    const newAccount = { email, password, role, name, mssv };
    accounts.push(newAccount);
    saveAccounts();

    res.json({
        message: "Tạo tài khoản thành công",
        account: { email, role, name, mssv }
    });
});

// Update account role
app.put('/api/accounts/:email/role', isAuthenticated, isAdmin, (req, res) => {
    const { email } = req.params;
    const { role } = req.body;

    const account = accounts.find(acc => acc.email === email);
    if (!account) {
        return res.status(404).json({ message: "Tài khoản không tồn tại" });
    }

    account.role = role;
    saveAccounts();

    res.json({ message: "Cập nhật quyền thành công" });
});

// Delete account
app.delete('/api/accounts/:email', isAuthenticated, isAdmin, (req, res) => {
    const { email } = req.params;

    if (email === req.session.user.email) {
        return res.status(400).json({ message: "Không thể xóa tài khoản của chính mình" });
    }

    accounts = accounts.filter(acc => acc.email !== email);
    saveAccounts();

    res.json({ message: "Xóa tài khoản thành công" });
});

// API CHATBOT TOÀN DIỆN (Biết mọi thông tin trong hệ thống)
// ==================================================================
app.post('/api/chat', async (req, res) => {
    try {
        const userMessage = req.body.message || "Xin chào";

        // 1. Kiểm tra kết nối Groq
        if (!groq) {
            return res.json({ reply: "⚠️ Lỗi: Server chưa kết nối Groq (Kiểm tra file .env)." });
        }
let statusData = {}; 
    try {
        // Cố gắng đọc file, nếu lỗi (file không tồn tại) thì vẫn chạy tiếp với object rỗng
        if (fs.existsSync('assignmentStatus.json')) {
            const rawData = fs.readFileSync('assignmentStatus.json', 'utf8');
            statusData = JSON.parse(rawData);
        }
    } catch (e) {
        console.log("⚠️ Không đọc được file assignmentStatus.json, bỏ qua.");
    }
        // --- HÀM PHỤ TRỢ: Tìm tên người dùng qua Email ---
        const getName = (email) => {
            const acc = (accounts || []).find(a => a.email === email || a.authorEmail === email);
            return acc ? acc.name : email; // Nếu không thấy tên thì trả về email
        };
        

        // 2. THU THẬP TOÀN BỘ DỮ LIỆU WEBSITE (DATA AGGREGATION)
        // Lưu ý: Chúng ta lọc bỏ mật khẩu để bảo mật

        const fullContext = {
            currentTime: new Date().toLocaleString('vi-VN'), // Thời gian hiện tại của server
            
            // 2.1. Thông tin lớp học
            classInfo: classInfo || { name: "Chưa cập nhật", teacher: "Chưa cập nhật" },

            // 2.2. Danh sách thành viên (Lọc bỏ password)
            members: (accounts || []).map(acc => ({
                name: acc.name,
                mssv: acc.mssv,
                role: acc.role, // Admin hay Member
                email: acc.email
            })),

            // 2.3. Thông báo (Lấy 10 tin mới nhất)
            notifications: (notifications || []).slice(0, 10).map(n => ({
                time: n.time,
                title: n.title,
                content: n.content
            })),

            // 2.4. Bài tập
            assignments: (assignments || []).map(a => ({
                title: a.title,
                deadline: a.deadline,
                description: a.content || "Không có mô tả"
            })),
            // 2.5. Tình trạng nộp bài (Đã xử lý ra tên người làm)
        assignmentStatusReport: (assignments || []).map(assign => {
            const doneList = []; // Danh sách người đã làm bài này
            
            // Duyệt qua từng người dùng trong file JSON status
            Object.keys(statusData).forEach(email => {
                // Kiểm tra xem người này có đánh dấu true cho bài tập này không
                // Lưu ý: Key trong JSON status là ID bài tập
                if (statusData[email] && statusData[email][String(assign.id)] === true) {
                    // Tìm tên thật dựa vào email (để AI đọc tên cho thân thiện)
                    const user = accounts.find(acc => acc.email === email);
                    doneList.push(user ? user.name : email);
                }
            });

            return {
                assignmentTitle: assign.title,
                completedBy: doneList.length > 0 ? doneList : ["Chưa có ai nộp"]
            };
        }),
          

            // 2.5. Thảo luận Q&A (Bài đăng + Comment + Like)
            discussions: (qnaPosts || []).slice(0, 15).map(post => ({
                author: post.authorName, // Tên người đăng
                content: post.content || "(Chỉ có hình ảnh/video)",
                time: new Date(post.createdAt).toLocaleString('vi-VN'),
                likesCount: post.likes,
                likedBy: post.likedBy.map(email => getName(email)).join(", "), // Danh sách tên người like
                isSolved: post.solved ? "Đã giải quyết" : "Chưa giải quyết",
                comments: (post.comments || []).map(c => ({
                    commenter: c.authorName,
                    text: c.content,
                    time: new Date(c.createdAt).toLocaleString('vi-VN')
                }))
            }))
        };

        // 3. TẠO PROMPT HỆ THỐNG (Biến dữ liệu JSON thành văn bản dễ hiểu cho AI)
        const systemPrompt = `
        Bạn là "Trợ lý ảo thông minh" của hệ thống E16Connect.
        Nhiệm vụ của bạn là trả lời mọi câu hỏi dựa trên CƠ SỞ DỮ LIỆU THỜI GIAN THỰC dưới đây.

        === THỜI GIAN HIỆN TẠI ===
        ${fullContext.currentTime}

        === 1. DANH SÁCH LỚP HỌC (${fullContext.members.length} thành viên) ===
        ${JSON.stringify(fullContext.members, null, 2)}

        === 2. THÔNG BÁO TỪ GIẢNG VIÊN ===
        ${JSON.stringify(fullContext.notifications, null, 2)}

        === 3. BÀI TẬP VÀ DEADLINE ===
        ${JSON.stringify(fullContext.assignments, null, 2)}

        === 4. DIỄN ĐÀN THẢO LUẬN (Q&A) ===
        ${JSON.stringify(fullContext.discussions, null, 2)}
        === 5. TÌNH TRẠNG NỘP BÀI (Ai đã làm bài nào) ===
        ${JSON.stringify(fullContext.assignmentStatusReport, null, 2)}
        

        --------------------------------------------------
        HƯỚNG DẪN TRẢ LỜI:
        1. Bạn có quyền truy cập mọi thông tin trên. Hãy trả lời chi tiết và chính xác.
        2. Nếu người dùng hỏi về "Bài viết của A", hãy tìm trong mục DIỄN ĐÀN.
        3. Nếu hỏi "Ai like bài viết?", hãy xem trường 'likedBy'.
        4. Nếu hỏi "Lớp có ai tên X?", hãy tìm trong DANH SÁCH LỚP.
        5. Nếu được hỏi "Ai đã làm bài tập X?", hãy tra cứu trong mục [5. TÌNH TRẠNG NỘP BÀI].
        6. Nếu được hỏi "Ai chưa làm bài tập X?", hãy so sánh danh sách lớp (mục 1) với danh sách đã nộp (mục 5) để tìm ra người chưa nộp.
        7. Trả lời bằng tiếng Việt, giọng điệu thân thiện, hữu ích.
        8. Tuyệt đối không bịa đặt thông tin nếu không thấy trong dữ liệu.
        `;

        // 4. GỬI LÊN GROQ AI
        const chatCompletion = await groq.chat.completions.create({
            messages: [
                { role: "system", content: systemPrompt },
                { role: "user", content: userMessage }
            ],
            model: "llama-3.3-70b-versatile", // Model xịn nhất hiện tại
            temperature: 0.5, // Độ sáng tạo vừa phải để đảm bảo chính xác
            max_tokens: 1024  // Giới hạn độ dài câu trả lời
        });

        const botReply = chatCompletion.choices[0]?.message?.content || "Xin lỗi, tôi đang suy nghĩ...";
        res.json({ reply: botReply });

    } catch (error) {
        console.error("❌ Lỗi Chatbot:", error.message);
        res.json({ reply: "Hệ thống đang bận, vui lòng thử lại sau." });
    }
});

// Change account password (admin) ------------------------------------------------
app.put('/api/accounts/:email/password', isAuthenticated, isAdmin, (req, res) => {
  const email = String(req.params.email || '').trim().toLowerCase();
  const { password } = req.body;
  if (!password) return res.status(400).json({ message: 'Thiếu mật khẩu mới' });

  const acc = accounts.find(a => String(a.email || '').toLowerCase() === email);
  if (!acc) return res.status(404).json({ message: 'Không tìm thấy tài khoản' });

  acc.password = String(password);
  saveAccounts();
  res.json({ message: 'Đổi mật khẩu thành công' });
});
// -------------------------------------------------------------------------------

app.post('/reset-password', (req, res) => {
  const { token, password } = req.body;

  const tokens = loadResetTokens();
  const info = tokens[token];

  if (!info) {
    return res.status(400).json({ message: 'Token không hợp lệ' });
  }

  if (Date.now() > info.expiresAt) {
    delete tokens[token];
    saveResetTokens(tokens);
    return res.status(400).json({ message: 'Token đã hết hạn' });
  }

  const acc = accounts.find(a => a.email === info.email);
  if (!acc) {
    return res.status(404).json({ message: 'Tài khoản không tồn tại' });
  }

  acc.password = String(password);
  saveAccounts();

  // hủy token sau khi dùng
  delete tokens[token];
  saveResetTokens(tokens);

  res.json({ message: 'Đổi mật khẩu thành công' });
});


// ================== STUDENTS ENDPOINTS (admin) ==================

// Get students list (all authenticated can view)
app.get('/api/students', isAuthenticated, (req, res) => {
  res.json(students);
});

// Create student + account in one operation (admin only)
// body: { name, mssv, email }
app.post('/api/students', isAuthenticated, isAdmin, (req, res) => {
  const { name, mssv, email } = req.body;
  if (!name || !mssv || !email) return res.status(400).json({ message: 'Thiếu thông tin' });

  const mail = String(email).trim().toLowerCase();

  // Avoid duplicates
  if (students.find(s => s.mssv === String(mssv).trim() || String(s.email).toLowerCase() === mail)) {
    return res.status(400).json({ message: 'Sinh viên đã tồn tại' });
  }
  if (accounts.find(a => String(a.email).toLowerCase() === mail)) {
    return res.status(400).json({ message: 'Tài khoản đã tồn tại' });
  }

  const st = { name: name.trim(), mssv: String(mssv).trim(), email: mail };
  students.push(st);
  saveStudents();

  // create account with email as username and default password = mssv
  const newAcc = {
    email: mail,
    password: String(mssv).trim(),
    role: 'member',
    name: st.name,
    mssv: st.mssv
  };
  accounts.push(newAcc);
  saveAccounts();

  res.json({
    message: 'Tạo sinh viên và tài khoản thành công',
    student: st,
    account: { email: newAcc.email, role: newAcc.role, name: newAcc.name, mssv: newAcc.mssv }
  });
});

// Thêm đoạn code này vào server.js, sau endpoint POST /api/students

// Update student (admin only)
// PUT /api/students/:mssv
app.put('/api/students/:mssv', isAuthenticated, isAdmin, (req, res) => {
  const oldMssv = String(req.params.mssv).trim();
  const { name, email, oldEmail } = req.body;
  
  if (!name || !email) {
    return res.status(400).json({ message: 'Thiếu thông tin' });
  }

  // Find student by old MSSV
  const studentIndex = students.findIndex(s => String(s.mssv).trim() === oldMssv);
  if (studentIndex === -1) {
    return res.status(404).json({ message: 'Không tìm thấy sinh viên' });
  }

  const normalizedEmail = String(email).trim().toLowerCase();
  const normalizedOldEmail = String(oldEmail || students[studentIndex].email).trim().toLowerCase();

  // Check if new email already exists (and it's not the same student)
  const emailExists = students.some((s, idx) => 
    idx !== studentIndex && String(s.email).toLowerCase() === normalizedEmail
  );
  if (emailExists) {
    return res.status(400).json({ message: 'Email đã được sử dụng bởi sinh viên khác' });
  }

  // Update student info
  students[studentIndex].name = name.trim();
  students[studentIndex].email = normalizedEmail;
  saveStudents();

  // Update corresponding account if email changed
  if (normalizedOldEmail !== normalizedEmail) {
    const accountIndex = accounts.findIndex(a => 
      String(a.email).toLowerCase() === normalizedOldEmail
    );
    
    if (accountIndex !== -1) {
      accounts[accountIndex].email = normalizedEmail;
      accounts[accountIndex].name = name.trim();
      saveAccounts();
    }
  } else {
    // Just update name if email didn't change
    const accountIndex = accounts.findIndex(a => 
      String(a.email).toLowerCase() === normalizedEmail
    );
    if (accountIndex !== -1) {
      accounts[accountIndex].name = name.trim();
      saveAccounts();
    }
  }

  res.json({
    message: 'Cập nhật sinh viên thành công',
    student: students[studentIndex]
  });
});

// Delete student (admin only)
// DELETE /api/students/:mssv
app.delete('/api/students/:mssv', isAuthenticated, isAdmin, (req, res) => {
  const mssv = String(req.params.mssv).trim();
  
  const studentIndex = students.findIndex(s => String(s.mssv).trim() === mssv);
  if (studentIndex === -1) {
    return res.status(404).json({ message: 'Không tìm thấy sinh viên' });
  }

  const student = students[studentIndex];
  const email = String(student.email).toLowerCase();

  // Remove student
  students.splice(studentIndex, 1);
  saveStudents();

  // Remove corresponding account
  const accountIndex = accounts.findIndex(a => 
    String(a.email).toLowerCase() === email
  );
  if (accountIndex !== -1) {
    accounts.splice(accountIndex, 1);
    saveAccounts();
  }

  res.json({ message: 'Xóa sinh viên thành công' });
});

// Optional: delete student (and optionally account) - not auto-enabled here.
// If you want deletion behavior, we can add it later.

// ================== ASSIGNMENTS API ==================

app.get("/api/assignments", isAuthenticated, (req, res) => {
    res.json(assignments);
});

app.post("/api/assignments", isAuthenticated, isAdmin, async (req, res) => {
    const { title, content, deadline, start } = req.body;

    if (!title || !content || !deadline) {
        return res.status(400).json({ message: "Thiếu dữ liệu" });
    }

    const a = {
        id: Date.now(),
        title,
        content,
        start: start || '',
        deadline,
        createdAt: new Date().toISOString(),
        ownerEmail: req.session.user.email
    };

    assignments.push(a);
    fs.writeFileSync(ASSIGNMENTS_PATH, JSON.stringify(assignments, null, 2));

    // 🔥 GỬI EMAIL THÔNG BÁO
    try {
        await notifyNewAssignment(a, req.session.user.name);
    } catch (e) {
        console.error('Error sending assignment email:', e);
    }

    res.json({ message: "Tạo bài tập thành công", a });
});

// GET per-assignment status (list users + completed flag)
app.get("/api/assignments/:id/status", isAuthenticated, (req, res) => {
  try {
    const id = String(req.params.id);
    const status = fs.existsSync(STATUS_PATH) ? JSON.parse(fs.readFileSync(STATUS_PATH, "utf8")) : {};
    const result = accounts.map(acc => {
      const completedMap = status[acc.email] || {};
      return {
        email: acc.email,
        name: acc.name || acc.email,
        role: acc.role || 'member',
        completed: !!completedMap[id]
      };
    });

    res.json({ assignmentId: id, users: result });
  } catch (err) {
    console.error("[ERR] GET /api/assignments/:id/status", err);
    res.status(500).json({ error: "Lỗi server" });
  }
});

// Assignment status storage helpers
function loadStatus() {
  try {
    return JSON.parse(fs.readFileSync(STATUS_PATH, "utf8"));
  } catch {
    return {};
  }
}
function saveStatus(data) {
  fs.writeFileSync(STATUS_PATH, JSON.stringify(data, null, 2));
}

app.put("/api/assignments/:id", requireLogin, (req, res) => {
  const id = parseInt(req.params.id);
  const { title, content, start, deadline } = req.body;
  const user = req.session.user;

  const idx = assignments.findIndex(a => a.id === id);
  if (idx === -1) return res.status(404).json({ error: "Assignment not found" });

  const item = assignments[idx];

  if (item.ownerEmail !== user.email && user.role !== "admin") {
    return res.status(403).json({ error: "Không có quyền chỉnh sửa" });
  }

  assignments[idx] = {
    ...item,
    title: title ?? item.title,
    content: content ?? item.content,
    start: start ?? item.start,
    deadline: deadline ?? item.deadline
  };

  fs.writeFileSync(ASSIGNMENTS_PATH, JSON.stringify(assignments, null, 2));
  res.json(assignments[idx]);
});

app.delete("/api/assignments/:id", requireLogin, (req, res) => {
  const id = parseInt(req.params.id);
  const user = req.session.user;

  const idx = assignments.findIndex(a => a.id === id);
  if (idx === -1) return res.status(404).json({ error: "Not found" });

  const item = assignments[idx];

  if (item.ownerEmail !== user.email && user.role !== "admin") {
    return res.status(403).json({ error: "Không có quyền xóa" });
  }

  assignments.splice(idx, 1);
  fs.writeFileSync(ASSIGNMENTS_PATH, JSON.stringify(assignments, null, 2));

  const status = loadStatus();
  Object.keys(status).forEach(email => {
    delete status[email]?.[id];
  });
  saveStatus(status);

  res.json({ success: true });
});

app.post("/api/assignments/:id/complete", requireLogin, (req, res) => {
  const id = String(req.params.id);
  const { completed } = req.body;
  const email = req.session.user.email;

  const status = loadStatus();

  if (!status[email]) status[email] = {};
  status[email][id] = completed === true;

  saveStatus(status);

  res.json({ id, completed });
});

app.get("/api/assignments/status-all", requireLogin, (req, res) => {
  const allStatus = loadStatus();
  res.json(allStatus);
});

// ================== ACCOUNTS LIST (safe) ==================
app.get("/api/accounts/list", requireLogin, (req, res) => {
  const safeAccounts = accounts.map(acc => ({
    email: acc.email,
    name: acc.name,
    mssv: acc.mssv,
    role: acc.role
  }));
  res.json(safeAccounts);
});

// ================== NOTIFICATIONS (files[] support) ==================

app.get('/api/notifications', isAuthenticated, (req, res) => {
    res.json(notifications);
});

app.post("/api/notifications", isAuthenticated, isAdmin, upload.array("files", 5), async (req, res) => {
  const { title, content } = req.body;
  if (!title || !content) {
    return res.status(400).json({ message: "Thiếu dữ liệu" });
  }

  const files = req.files || [];
  if (files.length > 5) return res.status(400).json({ message: "Tối đa 5 file" });

  const totalBytes = files.reduce((s, f) => s + (f.size || 0), 0);
  if (totalBytes > 200 * 1024 * 1024) {
    files.forEach(f => { try { fs.unlinkSync(path.join(__dirname, 'uploads', f.filename)); } catch(e){} });
    return res.status(400).json({ message: "Tổng kích thước file vượt quá 200 MB" });
  }

  const filenames = files.map(f => f.filename);

  const noti = {
    id: Date.now(),
    author: req.session.user.name,
    time: new Date().toLocaleString("vi-VN"),
    title,
    content,
    files: filenames
  };

  notifications.unshift(noti);
  saveNotifications();

  // 🔥 GỬI EMAIL THÔNG BÁO
  try {
    await notifyNewNotification(noti);
  } catch (e) {
    console.error('Error sending notification email:', e);
  }

  res.json({ message: "Tạo thông báo thành công", noti });
});

app.delete('/api/notifications/:id', isAuthenticated, isAdmin, (req, res) => {
  const id = parseInt(req.params.id);
  const noti = notifications.find(n => n.id === id);

  if (!noti) return res.status(404).json({ message: "Không tìm thấy thông báo" });

  const files = Array.isArray(noti.files) ? noti.files : (noti.file ? [noti.file] : []);
  files.forEach(fn => {
    const filePath = path.join(__dirname, 'uploads', fn);
    if (fs.existsSync(filePath)) fs.unlinkSync(filePath);
  });

  notifications = notifications.filter(n => n.id !== id);
  saveNotifications();
  res.json({ message: "Đã xóa thông báo" });
});

app.put("/api/notifications/:id", isAuthenticated, isAdmin, upload.array("files[]", 5), (req, res) => {
  const id = Number(req.params.id);
  const { title, content } = req.body;

  const noti = notifications.find(n => n.id === id);
  if (!noti) return res.status(404).json({ message: "Không tìm thấy thông báo" });

  noti.title = title || noti.title;
  noti.content = content || noti.content;

  const files = req.files || [];
  if (files.length) {
    if (files.length > 5) {
      files.forEach(f => { try { fs.unlinkSync(path.join(__dirname, 'uploads', f.filename)); } catch(e){} });
      return res.status(400).json({ message: "Tối đa 5 file" });
    }
    const totalBytes = files.reduce((s, f) => s + (f.size || 0), 0);
    if (totalBytes > 200 * 1024 * 1024) {
      files.forEach(f => { try { fs.unlinkSync(path.join(__dirname, 'uploads', f.filename)); } catch(e){} });
      return res.status(400).json({ message: "Tổng kích thước file vượt quá 200 MB" });
    }

    if (Array.isArray(noti.files) && noti.files.length) {
      noti.files.forEach(fn => {
        const fp = path.join(__dirname, 'uploads', fn);
        if (fs.existsSync(fp)) fs.unlinkSync(fp);
      });
    } else if (noti.file) {
      const fp = path.join(__dirname, 'uploads', noti.file);
      if (fs.existsSync(fp)) fs.unlinkSync(fp);
      delete noti.file;
    }

    noti.files = files.map(f => f.filename);
  }

  saveNotifications();
  res.json({ message: "Cập nhật thành công", noti });
});

// ================== Q&A / POSTS (files[] support) ==================

app.get('/api/qna', isAuthenticated, (req, res) => {
    res.json(qnaPosts);
});

app.post('/api/qna', isAuthenticated, upload.array('files', 5), (req, res) => {
    const { content } = req.body;
    const files = req.files || [];

    if ((!content || content.trim() === '') && files.length === 0) {
        return res.status(400).json({ message: "Cần có nội dung hoặc file đính kèm" });
    }

    if (files.length > 5) {
        files.forEach(f => { try { fs.unlinkSync(path.join(__dirname, 'uploads', f.filename)); } catch(e){} });
        return res.status(400).json({ message: "Tối đa 5 file" });
    }
    const totalBytes = files.reduce((s, f) => s + (f.size || 0), 0);
    if (totalBytes > 200 * 1024 * 1024) {
        files.forEach(f => { try { fs.unlinkSync(path.join(__dirname, 'uploads', f.filename)); } catch(e){} });
        return res.status(400).json({ message: "Tổng kích thước file vượt quá 200 MB" });
    }

    const filenames = files.map(f => f.filename);

const post = {
  id: Date.now(),
  authorName: req.session.user.name,
  authorEmail: req.session.user.email,
  content: content || "",
  files: filenames,
  likes: 0,
  likedBy: [],
  comments: [],
  createdAt: new Date().toISOString(),
  solved: false,
  acceptedCommentId: null
};

    qnaPosts.unshift(post);
    saveQnAPosts();

    res.json({ message: "Đăng bài thành công", post });
});

app.post('/api/qna/:id/like', isAuthenticated, async (req, res) => {
    const id = parseInt(req.params.id);
    const post = qnaPosts.find(p => p.id === id);

    if (!post) {
        return res.status(404).json({ message: "Không tìm thấy bài viết" });
    }

    const userEmail = req.session.user.email;
    const likedIndex = post.likedBy.indexOf(userEmail);

    if (likedIndex > -1) {
        // Unlike
        post.likedBy.splice(likedIndex, 1);
        post.likes--;
    } else {
        // Like
        post.likedBy.push(userEmail);
        post.likes++;

        // 🔥 GỬI EMAIL THÔNG BÁO CHO CHỦ BÀI VIẾT
        try {
            await notifyNewLike(post, req.session.user.name, userEmail, post.authorEmail);
        } catch (e) {
            console.error('Error sending like email:', e);
        }
    }

    saveQnAPosts();
    res.json({ message: "OK", likes: post.likes });
});

app.post('/api/qna/:id/comment', isAuthenticated, async (req, res) => {
    const id = parseInt(req.params.id);
    const { content } = req.body;

    if (!content) {
        return res.status(400).json({ message: "Nội dung comment không được trống" });
    }

    const post = qnaPosts.find(p => p.id === id);
    if (!post) {
        return res.status(404).json({ message: "Không tìm thấy bài viết" });
    }

    const comment = {
        id: Date.now(),
        authorName: req.session.user.name,
        authorEmail: req.session.user.email,
        content: content,
        createdAt: new Date().toISOString()
    };

    post.comments.push(comment);
    saveQnAPosts();

    // 🔥 GỬI EMAIL THÔNG BÁO CHO CHỦ BÀI VIẾT
    try {
        await notifyNewComment(post, comment, post.authorEmail);
    } catch (e) {
        console.error('Error sending comment email:', e);
    }

    res.json({ message: "Đã thêm bình luận", comment });
});

app.put('/api/qna/:id', isAuthenticated, upload.array('files[]', 5), (req, res) => {
    const id = parseInt(req.params.id);
    const { content } = req.body;
    const files = req.files || [];

    const post = qnaPosts.find(p => p.id === id);
    if (!post) {
        return res.status(404).json({ message: "Không tìm thấy bài viết" });
    }

    if (post.authorEmail !== req.session.user.email) {
        files.forEach(f => { try { fs.unlinkSync(path.join(__dirname, 'uploads', f.filename)); } catch(e){} });
        return res.status(403).json({ message: "Bạn không có quyền chỉnh sửa" });
    }

    post.content = (typeof content === 'string') ? content : post.content;

    if (files.length) {
        if (files.length > 5) {
            files.forEach(f => { try { fs.unlinkSync(path.join(__dirname, 'uploads', f.filename)); } catch(e){} });
            return res.status(400).json({ message: "Tối đa 5 file" });
        }
        const totalBytes = files.reduce((s, f) => s + (f.size || 0), 0);
        if (totalBytes > 200 * 1024 * 1024) {
            files.forEach(f => { try { fs.unlinkSync(path.join(__dirname, 'uploads', f.filename)); } catch(e){} });
            return res.status(400).json({ message: "Tổng kích thước file vượt quá 200 MB" });
        }

        const oldFiles = Array.isArray(post.files) ? post.files : (post.image ? [post.image] : []);
        oldFiles.forEach(fn => {
            const fp = path.join(__dirname, 'uploads', fn);
            if (fs.existsSync(fp)) fs.unlinkSync(fp);
        });

        post.files = files.map(f => f.filename);
        if (post.image) delete post.image;
    }

    saveQnAPosts();
    res.json({ message: "Cập nhật bài viết thành công", post });
});

app.delete('/api/qna/:postId/comment/:commentId', isAuthenticated, (req, res) => {
  const postId = parseInt(req.params.postId);
  const commentId = parseInt(req.params.commentId);
  const user = req.session.user;

  const post = qnaPosts.find(p => p.id === postId);
  if (!post) return res.status(404).json({ message: 'Post not found' });

  const c = post.comments.find(c => c.id === commentId);
  if (!c) return res.status(404).json({ message: 'Comment not found' });

  if (c.authorEmail !== user.email && user.role !== 'admin') {
    return res.status(403).json({ message: 'No permission' });
  }

  post.comments = post.comments.filter(c => c.id !== commentId);
  if (post.acceptedCommentId === commentId) {
    post.acceptedCommentId = null;
    post.solved = false;
  }

  saveQnAPosts();
  res.json({ message: 'Deleted' });
});


app.delete('/api/qna/:id', isAuthenticated, (req, res) => {
    const id = parseInt(req.params.id);
    const post = qnaPosts.find(p => p.id === id);

    if (!post) {
        return res.status(404).json({ message: "Không tìm thấy bài viết" });
    }

    const isOwner = post.authorEmail === req.session.user.email;
    const isAdminUser = req.session.user.role === 'admin';

    if (!isOwner && !isAdminUser) {
        return res.status(403).json({ message: "Bạn không có quyền xóa" });
    }

    const files = Array.isArray(post.files) ? post.files : (post.image ? [post.image] : []);
    files.forEach(fn => {
        const filePath = path.join(__dirname, 'uploads', fn);
        if (fs.existsSync(filePath)) fs.unlinkSync(filePath);
    });

    qnaPosts = qnaPosts.filter(p => p.id !== id);
    saveQnAPosts();

    res.json({ message: "Đã xóa bài viết" });
});

// --- class info persistence ---
const CLASS_INFO_PATH = path.join(__dirname, 'classInfo.json');
let classInfo = {
  name: "Kỹ thuật phần mềm - SE101",
  system: "Chương trình tiên tiến",
  president: "Nguyễn Văn A",
  secretary: "Trần Thị B",
  teacher: "Lê Văn C"
};

function loadClassInfo(){
  try {
    if (fs.existsSync(CLASS_INFO_PATH)) {
      classInfo = JSON.parse(fs.readFileSync(CLASS_INFO_PATH, 'utf8'));
      console.log('📥 Loaded classInfo from file');
    } else {
      fs.writeFileSync(CLASS_INFO_PATH, JSON.stringify(classInfo, null, 2));
      console.log('⚠ No classInfo file, created default');
    }
  } catch(e) {
    console.error('Error loading classInfo', e);
  }
}
function saveClassInfo(){
  fs.writeFileSync(CLASS_INFO_PATH, JSON.stringify(classInfo, null, 2));
}
loadClassInfo();

// Public read
app.get('/api/class', isAuthenticated, (req, res) => {
  res.json(classInfo);
});

// Update (admin only)
app.put('/api/class', isAuthenticated, isAdmin, (req, res) => {
  const { name, system, president, secretary, teacher } = req.body;
  // permissive: only replace provided fields
  if (typeof name === 'string') classInfo.name = name;
  if (typeof system === 'string') classInfo.system = system;
  if (typeof president === 'string') classInfo.president = president;
  if (typeof secretary === 'string') classInfo.secretary = secretary;
  if (typeof teacher === 'string') classInfo.teacher = teacher;

  try {
    saveClassInfo();
    res.json({ message: 'Cập nhật thông tin lớp thành công', classInfo });
  } catch (e) {
    console.error('Save classInfo error', e);
    res.status(500).json({ message: 'Lỗi server khi lưu' });
  }
});

// ================== START SERVER ==================
// Mark accepted answer
app.put('/api/qna/:postId/accept/:commentId', isAuthenticated, (req, res) => {
  const postId = parseInt(req.params.postId);
  const commentId = parseInt(req.params.commentId);
  const user = req.session.user;

  const post = qnaPosts.find(p => p.id === postId);
  if (!post) return res.status(404).json({ message: 'Post not found' });

if (post.authorEmail !== user.email) {
  return res.status(403).json({ message: 'Chỉ chủ bài đăng mới được chọn giải đáp' });
}

  const comment = post.comments.find(c => c.id === commentId);
  if (!comment) return res.status(404).json({ message: 'Comment not found' });

  post.solved = true;
  post.acceptedCommentId = commentId;
  saveQnAPosts();

  res.json({ message: 'Accepted', post });
});

app.put('/api/qna/:postId/unaccept', isAuthenticated, (req, res) => {
  const postId = parseInt(req.params.postId);
  const user = req.session.user;

  const post = qnaPosts.find(p => p.id === postId);
  if (!post) return res.status(404).json({ message: 'Post not found' });

  if (post.authorEmail !== user.email) {
    return res.status(403).json({ message: 'Chỉ chủ bài đăng mới được bỏ giải đáp' });
  }

  post.solved = false;
  post.acceptedCommentId = null;
  saveQnAPosts();

  res.json({ message: 'Unaccepted' });
});

const PORT = process.env.PORT || 3000;
app.listen(PORT, () => {
  console.log('Server running on port ' + PORT);
});

