let tasks = JSON.parse(localStorage.getItem('tasks')) || [];
let currentTab = 'todo';

function saveTasks() {
    localStorage.setItem('tasks', JSON.stringify(tasks));
}

function showMessage(text) {
    const message = document.getElementById('message');
    message.textContent = text;
    message.style.display = 'block';
    setTimeout(() => message.style.display = 'none', 2000);
}

function renderTasks() {
    const taskList = document.getElementById('taskList');
    const calendar = document.getElementById('calendar');
    taskList.innerHTML = '';
    calendar.innerHTML = '';
    const now = new Date();
    const searchQuery = document.getElementById('searchInput').value.toLowerCase();

    if (currentTab === 'calendar') {
        taskList.classList.add('hidden');
        calendar.classList.remove('hidden');
        renderCalendar();
        return;
    }

    taskList.classList.remove('hidden');
    calendar.classList.add('hidden');

    let filteredTasks = tasks.filter(task => {
        const endDateTime = new Date(`${task.date}T${task.endTime}`);
        const isPending = !task.completed && endDateTime < now;
        const matchesSearch = task.text.toLowerCase().includes(searchQuery) || 
                             task.category.toLowerCase().includes(searchQuery);
        return matchesSearch && (currentTab === 'todo' ? !isPending : isPending);
    });

    filteredTasks.sort((a, b) => new Date(`${b.date}T${b.startTime}`) - new Date(`${a.date}T${a.startTime}`));

    filteredTasks.forEach((task, index) => {
        const originalIndex = tasks.indexOf(task);
        const endDateTime = new Date(`${task.date}T${task.endTime}`);
        const startDateTime = new Date(`${task.date}T${task.startTime}`);
        const isPending = !task.completed && endDateTime < now;
        const isWarning = !task.completed && !isPending && (endDateTime - now) <= 3600000;

        const li = document.createElement('li');
        li.classList.toggle('completed', task.completed);
        li.classList.toggle('pending', isPending);
        li.classList.toggle('warning', isWarning);
        li.classList.add(task.priority);

        const subtasksHTML = task.subtasks ? task.subtasks.map((sub, i) => `
            <div>
                <input type="checkbox" ${sub.completed ? 'checked' : ''} onchange="toggleSubtask(${originalIndex}, ${i})">
                ${sub.text}
            </div>
        `).join('') : '';

        li.innerHTML = `
            <div class="task-container">
                <input type="checkbox" ${task.completed ? 'checked' : ''} onchange="toggleComplete(${originalIndex})">
                <span class="task-text">${task.text} (${task.category}) ${task.repeat !== 'none' ? '[Repeat: ' + task.repeat + ']' : ''}</span>
                ${task.completed ? '<span class="status">Completed</span>' : ''}
            </div>
            <button class="edit-button" onclick="editTask(${originalIndex})"><i class="fas fa-edit"></i></button>
            <button onclick="deleteTask(${originalIndex})" aria-label="Delete Task"><i class="fas fa-trash"></i></button>
            <div class="time-info">Date: ${task.date} | Start: ${task.startTime} | End: ${task.endTime}</div>
            ${subtasksHTML ? '<div class="subtasks">' + subtasksHTML + '</div>' : ''}
        `;
        taskList.appendChild(li);

        if (!task.completed && !isPending && startDateTime > now) {
            const timeToStart = startDateTime - now - 300000;
            if (timeToStart > 0) {
                setTimeout(() => {
                    if (Notification.permission === 'granted') new Notification(`Task Reminder: ${task.text} starts soon!`);
                }, timeToStart);
            }
        }
    });

    updateStats();
}

function renderCalendar() {
    const calendar = document.getElementById('calendar');
    const now = new Date();
    const startOfWeek = new Date(now.setDate(now.getDate() - now.getDay()));
    const days = [];

    for (let i = 0; i < 7; i++) {
        const day = new Date(startOfWeek);
        day.setDate(startOfWeek.getDate() + i);
        days.push(day.toISOString().split('T')[0]);
    }

    days.forEach(day => {
        const div = document.createElement('div');
        div.className = 'calendar-day';
        div.innerHTML = `<strong>${new Date(day).toLocaleDateString('en-US', { weekday: 'short', day: 'numeric' })}</strong>`;
        
        const dayTasks = tasks.filter(t => t.date === day);
        dayTasks.forEach((task) => {
            const taskDiv = document.createElement('div');
            taskDiv.className = 'calendar-task';
            taskDiv.textContent = `${task.startTime} - ${task.text}`;
            taskDiv.addEventListener('click', () => showTaskDetails(task));
            div.appendChild(taskDiv);
        });
        calendar.appendChild(div);
    });
}

function showTaskDetails(task) {
    const details = `
        Task: ${task.text}
        Category: ${task.category}
        Date: ${task.date}
        Start Time: ${task.startTime}
        End Time: ${task.endTime}
        Priority: ${task.priority.charAt(0).toUpperCase() + task.priority.slice(1)}
        Repeat: ${task.repeat !== 'none' ? task.repeat : 'No'}
        Status: ${task.completed ? 'Completed' : new Date(`${task.date}T${task.endTime}`) < new Date() ? 'Pending' : 'To-Do'}
        Subtasks: ${task.subtasks && task.subtasks.length ? task.subtasks.map(s => `${s.text} (${s.completed ? 'Done' : 'Pending'})`).join(', ') : 'None'}
    `;
    alert(details);
}

function addTask() {
    const taskInput = document.getElementById('taskInput');
    const taskDate = document.getElementById('taskDate').value;
    const startTime = document.getElementById('startTime').value;
    const endTime = document.getElementById('endTime').value;
    const priority = document.getElementById('priority').value;
    const category = document.getElementById('category').value.trim() || 'General';
    const repeat = document.getElementById('repeat').value;
    const taskText = taskInput.value.trim();

    if (taskText === '' || !taskDate || !startTime || !endTime) {
        alert('Please enter task, date, start time, and end time!');
        return;
    }

    const newTask = { text: taskText, date: taskDate, startTime, endTime, priority, category, repeat, completed: false, subtasks: [] };
    tasks.push(newTask);
    if (repeat !== 'none') scheduleRecurringTask(newTask);
    saveTasks();
    showMessage('Task Added Successfully!');
    renderTasks();
    clearInputs();
}

function scheduleRecurringTask(task) {
    const { date, startTime, endTime, repeat } = task;
    let nextDate = new Date(`${date}T${startTime}`);
    const interval = repeat === 'daily' ? 1 : repeat === 'weekly' ? 7 : 30;

    for (let i = 1; i <= 5; i++) {
        nextDate.setDate(nextDate.getDate() + interval);
        tasks.push({
            ...task,
            date: nextDate.toISOString().split('T')[0],
            startTime,
            endTime,
            subtasks: []
        });
    }
}

function editTask(index) {
    const task = tasks[index];
    document.getElementById('taskInput').value = task.text;
    document.getElementById('taskDate').value = task.date;
    document.getElementById('startTime').value = task.startTime;
    document.getElementById('endTime').value = task.endTime;
    document.getElementById('priority').value = task.priority;
    document.getElementById('category').value = task.category;
    document.getElementById('repeat').value = task.repeat;

    if (task.subtasks.length) {
        alert('Subtasks will be reset on edit. Re-add them if needed.');
    }

    tasks.splice(index, 1);
    saveTasks();
    renderTasks();
    showMessage('Edit mode: Update and add again.');
}

function toggleComplete(index) {
    tasks[index].completed = !tasks[index].completed;
    saveTasks();
    renderTasks();
}

function toggleSubtask(taskIndex, subIndex) {
    tasks[taskIndex].subtasks[subIndex].completed = !tasks[taskIndex].subtasks[subIndex].completed;
    saveTasks();
    renderTasks();
}

function deleteTask(index) {
    tasks.splice(index, 1);
    saveTasks();
    renderTasks();
}

function showTab(tab) {
    currentTab = tab;
    document.querySelectorAll('.tab-button').forEach(btn => btn.classList.remove('active'));
    document.querySelector(`.tab-button[onclick="showTab('${tab}')"]`).classList.add('active');
    renderTasks();
}

function viewRecords() {
    const taskList = document.getElementById('taskList');
    const calendar = document.getElementById('calendar');
    taskList.innerHTML = '';
    calendar.classList.add('hidden');
    taskList.classList.remove('hidden');

    tasks.sort((a, b) => new Date(`${b.date}T${b.startTime}`) - new Date(`${a.date}T${a.startTime}`));

    tasks.forEach((task, index) => {
        const endDateTime = new Date(`${task.date}T${task.endTime}`);
        const isPending = !task.completed && endDateTime < new Date();
        const isWarning = !task.completed && !isPending && (endDateTime - new Date()) <= 3600000;

        const li = document.createElement('li');
        li.classList.toggle('completed', task.completed);
        li.classList.toggle('pending', isPending);
        li.classList.toggle('warning', isWarning);
        li.classList.add(task.priority);

        const subtasksHTML = task.subtasks ? task.subtasks.map((sub, i) => `
            <div>
                <input type="checkbox" ${sub.completed ? 'checked' : ''} onchange="toggleSubtask(${index}, ${i})">
                ${sub.text}
            </div>
        `).join('') : '';

        li.innerHTML = `
            <div class="task-container">
                <input type="checkbox" ${task.completed ? 'checked' : ''} onchange="toggleComplete(${index})">
                <span class="task-text">${task.text} (${task.category}) ${task.repeat !== 'none' ? '[Repeat: ' + task.repeat + ']' : ''}</span>
                ${task.completed ? '<span class="status">Completed</span>' : ''}
            </div>
            <button class="edit-button" onclick="editTask(${index})"><i class="fas fa-edit"></i></button>
            <button onclick="deleteTask(${index})" aria-label="Delete Task"><i class="fas fa-trash"></i></button>
            <div class="time-info">Date: ${task.date} | Start: ${task.startTime} | End: ${task.endTime}</div>
            ${subtasksHTML ? '<div class="subtasks">' + subtasksHTML + '</div>' : ''}
        `;
        taskList.appendChild(li);
    });

    updateStats();
}

function updateStats() {
    const completed = tasks.filter(t => t.completed).length;
    const pending = tasks.filter(t => !t.completed && new Date(`${t.date}T${t.endTime}`) < new Date()).length;
    const total = tasks.length;

    document.getElementById('completedStats').textContent = `Completed: ${completed}`;
    document.getElementById('pendingStats').textContent = `Pending: ${pending}`;
    document.getElementById('totalStats').textContent = `Total: ${total}`;
}

function clearInputs() {
    document.getElementById('taskInput').value = '';
    document.getElementById('taskDate').value = '';
    document.getElementById('startTime').value = '';
    document.getElementById('endTime').value = '';
    document.getElementById('priority').value = 'low';
    document.getElementById('category').value = '';
    document.getElementById('repeat').value = 'none';
}

document.addEventListener('keydown', e => {
    if (e.key === 'Enter' && document.activeElement === document.getElementById('taskInput')) {
        addTask();
    } else if (e.key === 'Delete' && document.activeElement.tagName === 'LI') {
        const index = parseInt(document.activeElement.dataset.index);
        deleteTask(index);
    }
});

document.getElementById('taskInput').addEventListener('keypress', e => e.key === 'Enter' && addTask());
document.getElementById('searchInput').addEventListener('input', renderTasks);
document.getElementById('darkModeToggle').addEventListener('click', () => {
    document.body.classList.toggle('dark-mode');
    localStorage.setItem('darkMode', document.body.classList.contains('dark-mode'));
});

if (localStorage.getItem('darkMode') === 'true') document.body.classList.add('dark-mode');
if (Notification.permission !== 'denied') Notification.requestPermission();

renderTasks();