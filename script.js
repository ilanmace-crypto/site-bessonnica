// Чат-бот для бронирования столиков
let reservationData = {
    name: '',
    guests: '',
    date: '',
    time: '',
    phone: ''
};

let currentStep = 0;

const steps = [
    { field: 'name', question: 'Как вас зовут?' },
    { field: 'guests', question: 'Сколько гостей будет?' },
    { field: 'date', question: 'На какую дату вы хотите забронировать столик?' },
    { field: 'time', question: 'На какое время?' },
    { field: 'phone', question: 'Укажите ваш телефон для связи:' }
];

function toggleChat() {
    const chatbot = document.getElementById('chatbot');
    if (chatbot.style.display === 'none' || chatbot.style.display === '') {
        chatbot.style.display = 'flex';
    } else {
        chatbot.style.display = 'none';
    }
}

function openChat() {
    const chatbot = document.getElementById('chatbot');
    chatbot.style.display = 'flex';
}

function closeChat() {
    const chatbot = document.getElementById('chatbot');
    chatbot.style.display = 'none';
}

function handleKeyPress(event) {
    if (event.key === 'Enter') {
        sendMessage();
    }
}

function sendMessage() {
    const input = document.getElementById('userInput');
    const message = input.value.trim();
    
    if (message === '') return;
    
    // Добавляем сообщение пользователя
    addMessage(message, 'user-message');
    input.value = '';
    
    // Обрабатываем сообщение
    processMessage(message);
}

function addMessage(text, className) {
    const messagesContainer = document.getElementById('chatMessages');
    const messageDiv = document.createElement('div');
    messageDiv.className = `message ${className}`;
    messageDiv.innerHTML = `<p>${text}</p>`;
    messagesContainer.appendChild(messageDiv);
    messagesContainer.scrollTop = messagesContainer.scrollHeight;
}

function processMessage(message) {
    // Если это первый шаг или мы в процессе сбора информации
    if (currentStep < steps.length) {
        const step = steps[currentStep];
        reservationData[step.field] = message;
        currentStep++;
        
        if (currentStep < steps.length) {
            // Задаем следующий вопрос
            setTimeout(() => {
                addMessage(steps[currentStep].question, 'bot-message');
            }, 500);
        } else {
            // Все данные собраны, подтверждаем бронирование
            confirmReservation();
        }
    } else {
        // Если бронирование уже завершено
        setTimeout(() => {
            addMessage('Ваше бронирование уже оформлено. Если вы хотите изменить данные, пожалуйста, напишите "новое бронирование".', 'bot-message');
        }, 500);
    }
}

function confirmReservation() {
    const confirmationMessage = `
        Спасибо! Ваше бронирование подтверждено:
        
        Имя: ${reservationData.name}
        Количество гостей: ${reservationData.guests}
        Дата: ${reservationData.date}
        Время: ${reservationData.time}
        Телефон: ${reservationData.phone}
        
        Мы свяжемся с вами для подтверждения.
        
        Если вы хотите сделать новое бронирование, напишите "новое бронирование".
    `;
    
    setTimeout(() => {
        addMessage(confirmationMessage, 'bot-message');
        
        // Здесь можно добавить отправку данных на сервер
        sendReservationToServer(reservationData);
    }, 500);
}

function sendReservationToServer(data) {
    // Заглушка для отправки данных на сервер
    console.log('Отправка данных бронирования:', data);
    
    // В реальном проекте здесь будет AJAX запрос к серверу
    // Например:
    /*
    fetch('/api/reservation', {
        method: 'POST',
        headers: {
            'Content-Type': 'application/json',
        },
        body: JSON.stringify(data)
    })
    .then(response => response.json())
    .then(result => console.log('Успешно:', result))
    .catch(error => console.error('Ошибка:', error));
    */
}

// Обработка команды для нового бронирования
document.getElementById('userInput').addEventListener('input', function(e) {
    const message = e.target.value.toLowerCase();
    if (message === 'новое бронирование' && currentStep >= steps.length) {
        currentStep = 0;
        reservationData = {
            name: '',
            guests: '',
            date: '',
            time: '',
            phone: ''
        };
        e.target.value = '';
        addMessage('Отлично! Давайте оформим новое бронирование. ' + steps[0].question, 'bot-message');
    }
});

// Автоматический скролл вниз при открытии чата
document.getElementById('chatToggle').addEventListener('click', function() {
    setTimeout(() => {
        const messagesContainer = document.getElementById('chatMessages');
        messagesContainer.scrollTop = messagesContainer.scrollHeight;
    }, 100);
});

// Модальное окно для акций
const promotionsData = {
    1: {
        title: 'Акция 1',
        image: 'images/promotion1.jpg',
        description: 'Подробное описание акции 1. Здесь будет вся информация об этой акции, условия, сроки действия и другие детали.'
    },
    2: {
        title: 'Акция 2',
        image: 'images/promotion2.jpg',
        description: 'Подробное описание акции 2. Здесь будет вся информация об этой акции, условия, сроки действия и другие детали.'
    },
    3: {
        title: 'Акция 3',
        image: 'images/promotion3.jpg',
        description: 'Подробное описание акции 3. Здесь будет вся информация об этой акции, условия, сроки действия и другие детали.'
    },
    4: {
        title: 'Акция 4',
        image: 'images/promotion4.jpg',
        description: 'Подробное описание акции 4. Здесь будет вся информация об этой акции, условия, сроки действия и другие детали.'
    },
    5: {
        title: 'Акция 5',
        image: 'images/promotion5.jpg',
        description: 'Подробное описание акции 5. Здесь будет вся информация об этой акции, условия, сроки действия и другие детали.'
    }
};

function openModal(promotionId) {
    const modal = document.getElementById('promotionModal');
    const data = promotionsData[promotionId];
    
    document.getElementById('modalTitle').textContent = data.title;
    document.getElementById('modalImage').src = data.image;
    document.getElementById('modalDescription').textContent = data.description;
    
    modal.style.display = 'block';
    document.body.style.overflow = 'hidden'; // Блокируем прокрутку страницы
}

function closeModal() {
    const modal = document.getElementById('promotionModal');
    modal.style.display = 'none';
    document.body.style.overflow = 'auto'; // Возвращаем прокрутку страницы
}

// Закрытие модального окна при клике вне его содержимого
window.onclick = function(event) {
    const modal = document.getElementById('promotionModal');
    if (event.target == modal) {
        closeModal();
    }
}

// Закрытие модального окна по клавише Escape
document.addEventListener('keydown', function(event) {
    if (event.key === 'Escape') {
        closeModal();
    }
});

// Аккордеон для меню
function toggleAccordion(index) {
    const accordionItems = document.querySelectorAll('.accordion-item');
    
    // Закрываем все открытые секции
    accordionItems.forEach((item, i) => {
        if (i !== index) {
            item.classList.remove('active');
        }
    });
    
    // Переключаем текущую секцию
    accordionItems[index].classList.toggle('active');
}