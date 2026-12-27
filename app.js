const express = require('express');
const http = require('http');
const { Server } = require('socket.io');
const path = require('path');
const bcrypt = require('bcryptjs');

const app = express();
const server = http.createServer(app);
const io = new Server(server);

// Конфигурация
const PORT = 3000;
const SALT_ROUNDS = 10;

// Хранилище данных
const users = new Map();
const messages = [];

// Middleware
app.use(express.json());
app.use(express.urlencoded({ extended: true }));
app.use(express.static(path.join(__dirname, 'public')));

// Глобальные стили
const globalStyles = `
  :root {
    --primary: #4361ee;
    --primary-dark: #3a0ca3;
    --secondary: #4cc9f0;
    --danger: #f72585;
    --light: #f8f9fa;
    --dark: #212529;
    --gray: #6c757d;
    --light-gray: #e9ecef;
    --success: #38b000;
  }

  * {
    box-sizing: border-box;
    margin: 0;
    padding: 0;
    font-family: 'Segoe UI', Tahoma, Geneva, Verdana, sans-serif;
  }

  body {
    background: #f5f7fa;
    min-height: 100vh;
    color: var(--dark);
  }

  .container {
    max-width: 1200px;
    margin: 0 auto;
    padding: 20px;
  }

  .btn {
    display: inline-block;
    padding: 10px 20px;
    border: none;
    border-radius: 5px;
    cursor: pointer;
    text-decoration: none;
    font-weight: 500;
  }

  .btn-primary {
    background: var(--primary);
    color: white;
  }

  .card {
    background: white;
    border-radius: 10px;
    box-shadow: 0 2px 10px rgba(0,0,0,0.1);
    overflow: hidden;
  }

  .form-group {
    margin-bottom: 15px;
  }

  .form-control {
    width: 100%;
    padding: 10px;
    border: 1px solid #ddd;
    border-radius: 5px;
  }

  /* Стили чата */
  .chat-container {
    display: flex;
    flex-direction: column;
    height: 100vh;
    max-width: 1000px;
    margin: 0 auto;
    background: white;
  }

  .chat-header {
    background: var(--primary);
    color: white;
    padding: 15px;
    display: flex;
    justify-content: space-between;
    align-items: center;
  }

  .messages-container {
    flex: 1;
    padding: 20px;
    overflow-y: auto;
  }

  .message {
    max-width: 70%;
    padding: 10px 15px;
    margin-bottom: 10px;
    border-radius: 10px;
    word-break: break-word;
  }

  .message-user {
    background: var(--primary);
    color: white;
    margin-left: auto;
  }

  .message-other {
    background: var(--light-gray);
    margin-right: auto;
  }

  .message-input-container {
    display: flex;
    padding: 10px;
    border-top: 1px solid #eee;
  }

  .message-input {
    flex: 1;
    padding: 10px;
    border: 1px solid #ddd;
    border-radius: 5px;
    margin-right: 10px;
  }

  #error {
    color: var(--danger);
    text-align: center;
    margin-top: 10px;
  }
`;

// Маршруты
app.get('/', (req, res) => {
  res.send(`
    <!DOCTYPE html>
    <html>
    <head>
      <title>Чат</title>
      <meta charset="UTF-8">
      <meta name="viewport" content="width=device-width, initial-scale=1.0">
      <style>${globalStyles}</style>
    </head>
    <body>
      <div class="container" style="text-align: center; margin-top: 50px;">
        <h1 style="color: var(--primary);">Добро пожаловать в чат</h1>
        <div style="margin-top: 30px;">
          <a href="/login" class="btn btn-primary" style="margin-right: 10px;">Войти</a>
          <a href="/register" class="btn btn-primary">Регистрация</a>
        </div>
      </div>
    </body>
    </html>
  `);
});

app.get('/login', (req, res) => {
  res.send(`
    <!DOCTYPE html>
    <html>
    <head>
      <title>Вход</title>
      <meta charset="UTF-8">
      <meta name="viewport" content="width=device-width, initial-scale=1.0">
      <style>${globalStyles}</style>
    </head>
    <body>
      <div class="container">
        <div class="card" style="max-width: 400px; margin: 50px auto;">
          <div style="background: var(--primary); color: white; padding: 15px; text-align: center;">
            <h2>Вход в систему</h2>
          </div>
          <div style="padding: 20px;">
            <form id="authForm">
              <div class="form-group">
                <label>Имя пользователя</label>
                <input type="text" name="username" class="form-control" required>
              </div>
              <div class="form-group">
                <label>Пароль</label>
                <input type="password" name="password" class="form-control" required>
              </div>
              <button type="submit" class="btn btn-primary" style="width: 100%;">Войти</button>
            </form>
            <div style="text-align: center; margin-top: 15px;">
              Нет аккаунта? <a href="/register">Зарегистрируйтесь</a>
            </div>
            <div id="error"></div>
          </div>
        </div>
        <script>
          document.getElementById('authForm').addEventListener('submit', async (e) => {
            e.preventDefault();
            const formData = new FormData(e.target);
            const response = await fetch('/api/login', {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify(Object.fromEntries(formData))
            });
            const data = await response.json();
            
            if (data.success) {
              localStorage.setItem('chatUser', JSON.stringify(data.user));
              window.location.href = '/chat';
            } else {
              document.getElementById('error').textContent = data.error || 'Ошибка входа';
            }
          });
        </script>
      </div>
    </body>
    </html>
  `);
});

app.get('/register', (req, res) => {
  res.send(`
    <!DOCTYPE html>
    <html>
    <head>
      <title>Регистрация</title>
      <meta charset="UTF-8">
      <meta name="viewport" content="width=device-width, initial-scale=1.0">
      <style>${globalStyles}</style>
    </head>
    <body>
      <div class="container">
        <div class="card" style="max-width: 400px; margin: 50px auto;">
          <div style="background: var(--primary); color: white; padding: 15px; text-align: center;">
            <h2>Регистрация</h2>
          </div>
          <div style="padding: 20px;">
            <form id="authForm">
              <div class="form-group">
                <label>Имя пользователя</label>
                <input type="text" name="username" class="form-control" required>
              </div>
              <div class="form-group">
                <label>Пароль</label>
                <input type="password" name="password" class="form-control" required>
              </div>
              <button type="submit" class="btn btn-primary" style="width: 100%;">Зарегистрироваться</button>
            </form>
            <div style="text-align: center; margin-top: 15px;">
              Уже есть аккаунт? <a href="/login">Войдите</a>
            </div>
            <div id="error"></div>
          </div>
        </div>
        <script>
          document.getElementById('authForm').addEventListener('submit', async (e) => {
            e.preventDefault();
            const formData = new FormData(e.target);
            const response = await fetch('/api/register', {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify(Object.fromEntries(formData))
            });
            const data = await response.json();
            
            if (data.success) {
              alert('Регистрация успешна! Теперь войдите в систему');
              window.location.href = '/login';
            } else {
              document.getElementById('error').textContent = data.error || 'Ошибка регистрации';
            }
          });
        </script>
      </div>
    </body>
    </html>
  `);
});

app.get('/chat', (req, res) => {
  res.send(`
    <!DOCTYPE html>
    <html>
    <head>
      <title>Чат</title>
      <meta charset="UTF-8">
      <meta name="viewport" content="width=device-width, initial-scale=1.0">
      <style>${globalStyles}</style>
    </head>
    <body>
      <div class="chat-container">
        <div class="chat-header">
          <h2 style="margin: 0;">Чат</h2>
          <div style="display: flex; align-items: center; gap: 10px;">
            <div id="user-avatar" style="
              width: 30px;
              height: 30px;
              border-radius: 50%;
              background: #ddd;
              display: flex;
              align-items: center;
              justify-content: center;
              font-weight: bold;
            "></div>
            <div id="current-user" style="font-weight: 500;"></div>
            <button id="logout-btn" style="
              margin-left: 10px;
              padding: 5px 10px;
              background: var(--danger);
              color: white;
              border: none;
              border-radius: 5px;
              cursor: pointer;
            ">Выйти</button>
          </div>
        </div>
        
        <div class="messages-container" id="messages-container"></div>
        
        <div class="message-input-container">
          <input type="text" class="message-input" id="message-input" placeholder="Введите сообщение...">
          <button id="send-btn" style="
            padding: 0 15px;
            background: var(--primary);
            color: white;
            border: none;
            border-radius: 5px;
            cursor: pointer;
          ">Отправить</button>
        </div>
      </div>

      <script src="/socket.io/socket.io.js"></script>
      <script>
        const socket = io();
        let currentUser = JSON.parse(localStorage.getItem('chatUser'));
        
        if (!currentUser) {
          window.location.href = '/login';
          throw new Error('Пользователь не авторизован');
        }
        
        // Отображение информации о пользователе
        document.getElementById('current-user').textContent = currentUser.username;
        const avatar = document.getElementById('user-avatar');
        avatar.textContent = currentUser.username.charAt(0).toUpperCase();
        avatar.style.backgroundColor = currentUser.color;
        
        // Функция отправки сообщения
        function sendMessage() {
          const input = document.getElementById('message-input');
          const text = input.value.trim();
          
          if (text) {
            const message = {
              user: currentUser.username,
              text: text,
              color: currentUser.color,
              time: new Date().toISOString()
            };
            
            socket.emit('sendMessage', message);
            input.value = '';
          }
        }
        
        // Обработчики событий
        document.getElementById('send-btn').addEventListener('click', sendMessage);
        document.getElementById('message-input').addEventListener('keypress', (e) => {
          if (e.key === 'Enter') sendMessage();
        });
        
        document.getElementById('logout-btn').addEventListener('click', () => {
          localStorage.removeItem('chatUser');
          window.location.href = '/login';
        });
        
        // Функция отображения сообщения
        function displayMessage(msg, isCurrentUser = false) {
          const container = document.getElementById('messages-container');
          const messageEl = document.createElement('div');
          
          messageEl.className = 'message ' + (isCurrentUser ? 'message-user' : 'message-other');
          messageEl.innerHTML = \`
            <div style="font-weight: bold; color: \${isCurrentUser ? 'white' : msg.color}">\${msg.user}\${isCurrentUser ? ' (Вы)' : ''}</div>
            <div>\${msg.text}</div>
            <div style="font-size: 12px; text-align: right; margin-top: 5px; color: \${isCurrentUser ? 'rgba(255,255,255,0.7)' : '#666'}">
              \${new Date(msg.time).toLocaleTimeString()}
            </div>
          \`;
          
          container.appendChild(messageEl);
          container.scrollTop = container.scrollHeight;
        }
        
        // Получение истории сообщений
        socket.on('messageHistory', (msgs) => {
          const container = document.getElementById('messages-container');
          container.innerHTML = '';
          
          msgs.forEach(msg => {
            const isCurrentUser = msg.user === currentUser.username;
            displayMessage(msg, isCurrentUser);
          });
        });
        
        // Получение новых сообщений
        socket.on('newMessage', (msg) => {
          const isCurrentUser = msg.user === currentUser.username;
          displayMessage(msg, isCurrentUser);
        });
      </script>
    </body>
    </html>
  `);
});

// API
app.post('/api/register', async (req, res) => {
  try {
    const { username, password } = req.body;
    
    if (!username || !password) {
      return res.status(400).json({ error: 'Заполните все поля' });
    }
    
    if (users.has(username)) {
      return res.status(400).json({ error: 'Имя пользователя уже занято' });
    }
    
    const passwordHash = await bcrypt.hash(password, SALT_ROUNDS);
    const color = 'hsl(' + Math.floor(Math.random() * 360) + ', 70%, 60%)';
    
    users.set(username, { passwordHash, color });
    
    res.json({ 
      success: true,
      user: { username, color }
    });
  } catch (err) {
    console.error('Ошибка регистрации:', err);
    res.status(500).json({ error: 'Ошибка сервера' });
  }
});

app.post('/api/login', async (req, res) => {
  try {
    const { username, password } = req.body;
    
    if (!username || !password) {
      return res.status(400).json({ error: 'Заполните все поля' });
    }
    
    const user = users.get(username);
    if (!user) {
      return res.status(401).json({ error: 'Неверные данные для входа' });
    }
    
    const passwordMatch = await bcrypt.compare(password, user.passwordHash);
    if (!passwordMatch) {
      return res.status(401).json({ error: 'Неверные данные для входа' });
    }
    
    res.json({ 
      success: true,
      user: { username, color: user.color }
    });
  } catch (err) {
    console.error('Ошибка входа:', err);
    res.status(500).json({ error: 'Ошибка сервера' });
  }
});

// WebSocket
io.on('connection', (socket) => {
  console.log('Новое подключение');
  
  // Отправляем историю сообщений
  socket.emit('messageHistory', messages);
  
  // Обработка новых сообщений
  socket.on('sendMessage', (msg) => {
    console.log('Получено сообщение:', msg);
    messages.push(msg);
    io.emit('newMessage', msg);
  });
  
  socket.on('disconnect', () => {
    console.log('Пользователь отключен');
  });
});

// Запуск сервера
server.listen(PORT, () => {
  console.log(`Сервер запущен на http://localhost:${PORT}`);
});