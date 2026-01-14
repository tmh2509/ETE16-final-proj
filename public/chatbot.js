// public/chatbot.js

document.addEventListener("DOMContentLoaded", function () {
    // 1. CHÈN CSS VÀO TRANG
    const style = document.createElement('style');
    style.innerHTML = `
        /* Nút Chat tròn ở góc */
        .chat-toggler {
            position: fixed;
            bottom: 30px;
            right: 30px;
            height: 50px;
            width: 50px;
            background: #4A5AFE;
            border-radius: 50%;
            display: flex;
            align-items: center;
            justify-content: center;
            cursor: pointer;
            box-shadow: 0 4px 10px rgba(0,0,0,0.2);
            transition: all 0.3s ease;
            z-index: 9999;
        }
        .chat-toggler:hover { transform: scale(1.1); }
        .chat-toggler span { color: #fff; font-size: 24px; }
        
        /* Cửa sổ Chat */
        .chatbot-container {
            position: fixed;
            bottom: 90px;
            right: 30px;
            width: 350px;
            background: #fff;
            border-radius: 15px;
            box-shadow: 0 5px 20px rgba(0,0,0,0.15);
            overflow: hidden;
            opacity: 0;
            pointer-events: none;
            transform: translateY(20px);
            transition: all 0.3s ease;
            z-index: 9998;
            display: flex;
            flex-direction: column;
            height: 450px;
        }
        
        /* Hiện cửa sổ khi active */
        .chatbot-container.active {
            opacity: 1;
            pointer-events: auto;
            transform: translateY(0);
        }

        /* Header */
        .chat-header {
            background: #4A5AFE;
            padding: 15px;
            color: #fff;
            display: flex;
            align-items: center;
            justify-content: space-between;
        }
        .chat-header h3 { margin: 0; font-size: 16px; font-weight: 600; }
        .close-btn { cursor: pointer; font-size: 18px; }

        /* Khung tin nhắn */
        .chat-box {
            flex: 1;
            padding: 15px;
            overflow-y: auto;
            background: #f5f7fa;
            display: flex;
            flex-direction: column;
            gap: 10px;
        }
        .chat-box::-webkit-scrollbar { width: 6px; }
        .chat-box::-webkit-scrollbar-thumb { background: #ccc; border-radius: 3px; }

        /* Bong bóng chat */
        .message {
            max-width: 80%;
            padding: 10px 14px;
            border-radius: 10px;
            font-size: 14px;
            line-height: 1.4;
            word-wrap: break-word;
        }
        .message.user {
            background: #4A5AFE;
            color: #fff;
            align-self: flex-end;
            border-bottom-right-radius: 2px;
        }
        .message.bot {
            background: #eef0f6;
            color: #333;
            align-self: flex-start;
            border-bottom-left-radius: 2px;
        }
        
        /* Khu vực nhập liệu */
        .chat-input {
            padding: 10px;
            border-top: 1px solid #eee;
            background: #fff;
            display: flex;
            gap: 10px;
        }
        .chat-input textarea {
            flex: 1;
            border: 1px solid #ddd;
            border-radius: 20px;
            padding: 10px 15px;
            resize: none;
            height: 40px;
            outline: none;
            font-family: inherit;
        }
        .send-btn {
            background: none;
            border: none;
            color: #4A5AFE;
            cursor: pointer;
            font-weight: 700;
        }
        
        /* Hiệu ứng loading */
        .typing-indicator {
            font-style: italic;
            color: #888;
            font-size: 12px;
            margin-left: 5px;
            display: none;
        }
    `;
    document.head.appendChild(style);

    // 2. CHÈN HTML VÀO CUỐI BODY
    const chatHTML = `
        <div class="chat-toggler" id="chatToggler">
            <span>💬</span>
        </div>
        <div class="chatbot-container" id="chatbot">
            <div class="chat-header">
                <h3>Trợ lý Lớp Học</h3>
                <span class="close-btn" id="closeChat">✕</span>
            </div>
            <div class="chat-box" id="chatBox">
                <div class="message bot">Xin chào! Mình là AI hỗ trợ lớp học. Bạn cần tìm thông tin bài tập hay thông báo gì không?</div>
            </div>
            <div class="typing-indicator" id="typing">AI đang soạn tin...</div>
            <div class="chat-input">
                <textarea id="chatInput" placeholder="Nhập câu hỏi..."></textarea>
                <button class="send-btn" id="sendBtn">Gửi</button>
            </div>
        </div>
    `;
    const div = document.createElement('div');
    div.innerHTML = chatHTML;
    document.body.appendChild(div);

    // 3. XỬ LÝ SỰ KIỆN (LOGIC)
    const toggler = document.getElementById('chatToggler');
    const chatbot = document.getElementById('chatbot');
    const closeBtn = document.getElementById('closeChat');
    const sendBtn = document.getElementById('sendBtn');
    const input = document.getElementById('chatInput');
    const box = document.getElementById('chatBox');
    const typing = document.getElementById('typing');

    // Mở/Đóng chat
    toggler.addEventListener('click', () => chatbot.classList.toggle('active'));
    closeBtn.addEventListener('click', () => chatbot.classList.remove('active'));

    // Hàm gửi tin nhắn
    async function sendMessage() {
        const text = input.value.trim();
        if (!text) return;

        // 1. Hiện tin nhắn người dùng
        appendMessage(text, 'user');
        input.value = '';
        
        // 2. Hiện trạng thái đang gõ
        typing.style.display = 'block';
        box.scrollTop = box.scrollHeight;

        try {
            // 3. Gọi API Server (Code server bạn vừa sửa)
            const res = await fetch('/api/chat', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ message: text })
            });
            const data = await res.json();

            // 4. Hiện trả lời của AI
            typing.style.display = 'none';
            // Xử lý xuống dòng cho đẹp
            const formattedReply = data.reply.replace(/\n/g, '<br>').replace(/\*\*(.*?)\*\*/g, '<b>$1</b>'); 
            appendMessage(formattedReply, 'bot');

        } catch (err) {
            typing.style.display = 'none';
            appendMessage("Lỗi kết nối tới AI. Vui lòng thử lại sau.", 'bot');
        }
    }

    function appendMessage(text, sender) {
        const div = document.createElement('div');
        div.classList.add('message', sender);
        div.innerHTML = text;
        box.appendChild(div);
        box.scrollTop = box.scrollHeight;
    }

    // Sự kiện Click gửi
    sendBtn.addEventListener('click', sendMessage);

    // Sự kiện Enter để gửi (Shift+Enter để xuống dòng)
    input.addEventListener('keydown', (e) => {
        if (e.key === 'Enter' && !e.shiftKey) {
            e.preventDefault();
            sendMessage();
        }
    });
});