// Lấy canvas và context để vẽ.
const canvas = document.getElementById('fireworksCanvas'); // Lấy element canvas bằng ID.
const ctx = canvas.getContext('2d'); // Lấy context 2D để vẽ.

// Điều chỉnh canvas full màn hình.
canvas.width = window.innerWidth; // Set rộng bằng chiều rộng cửa sổ.
canvas.height = window.innerHeight; // Set cao bằng chiều cao cửa sổ.

// Xử lý resize cửa sổ để canvas luôn full.
window.addEventListener('resize', () => { // Listener cho event resize.
    canvas.width = window.innerWidth; // Cập nhật rộng.
    canvas.height = window.innerHeight; // Cập nhật cao.
});

// Tạo audio instances để phát nhiều âm thanh cùng lúc (clone).
const audioPool = []; // Mảng lưu audio clones.
for (let i = 0; i < 5; i++) { // Tạo 5 instances để tránh overlap.
    const audio = new Audio('firework_sound.mp3'); // Tạo new Audio mỗi lần.
    audioPool.push(audio);
}
let audioIndex = 0; // Index để lấy audio luân phiên.

// Mảng lưu fireworks (mỗi firework là một rocket phóng lên).
let fireworks = []; // Mảng fireworks.

// Mảng lưu particles (hạt nổ ra từ firework).
let particles = []; // Mảng particles.

// Hàm utility để lấy màu gradient ngẫu nhiên.
function getRandomColor() { // Trả về object màu RGB ngẫu nhiên.
    return {
        r: Math.floor(Math.random() * 255),
        g: Math.floor(Math.random() * 255),
        b: Math.floor(Math.random() * 255)
    };
}

// Class cho Particle (hạt nhỏ, cải tiến với sparkling và shape).
class Particle {
    constructor(x, y, vx, vy, color, size, life, type = 'circle') { // Thêm type cho shape (circle, star, line).
        this.x = x; // Vị trí x.
        this.y = y; // Vị trí y.
        this.vx = vx; // Vận tốc x.
        this.vy = vy; // Vận tốc y.
        this.color = color; // Màu.
        this.size = size; // Kích thước.
        this.life = life; // Tuổi thọ.
        this.alpha = 1; // Độ mờ.
        this.gravity = 0.08; // Gravity mạnh hơn để rơi nhanh giống thực.
        this.wind = (Math.random() - 0.5) * 0.02; // Gió ngẫu nhiên nhẹ (±0.01) để lệch hướng.
        this.type = type; // Type: circle, star, line.
        this.sparklePhase = Math.random() * Math.PI * 2; // Phase cho sparkling (lấp lánh).
    }

    update() { // Cập nhật, thêm wind và sparkling.
        this.vx += this.wind; // Áp dụng gió.
        this.vy += this.gravity; // Áp dụng gravity.
        this.x += this.vx; // Cập nhật x.
        this.y += this.vy; // Cập nhật y.
        // Fade-out easing: chậm ở đầu, nhanh ở cuối (quadratic ease).
        this.alpha = Math.pow(this.life / this.originalLife || this.life, 2); // Easing fade.
        this.life--; // Giảm đời.
        // Sparkling: thay đổi size nhẹ theo sin wave.
        this.size = this.originalSize || this.size * (1 + 0.2 * Math.sin(this.sparklePhase + Date.now() / 100));
        if (this.y > canvas.height || this.x < 0 || this.x > canvas.width) this.life = 0; // Xóa nếu ngoài màn.
    }

    draw() { // Vẽ với shape đa dạng.
        ctx.globalAlpha = this.alpha; // Set alpha toàn cục cho mượt.
        ctx.fillStyle = `rgb(${this.color.r}, ${this.color.g}, ${this.color.b})`; // Màu.
        if (this.type === 'circle') { // Vẽ circle.
            ctx.beginPath();
            ctx.arc(this.x, this.y, this.size, 0, Math.PI * 2);
            ctx.fill();
        } else if (this.type === 'star') { // Vẽ star đơn giản (5 cánh).
            ctx.beginPath();
            for (let i = 0; i < 10; i++) {
                const angle = i * Math.PI / 5;
                const r = i % 2 === 0 ? this.size : this.size / 2;
                ctx.lineTo(this.x + r * Math.cos(angle), this.y + r * Math.sin(angle));
            }
            ctx.closePath();
            ctx.fill();
        } else if (this.type === 'line') { // Vẽ line (giống mưa sao).
            ctx.beginPath();
            ctx.moveTo(this.x, this.y);
            ctx.lineTo(this.x - this.vx * 2, this.y - this.vy * 2); // Dựa vào vận tốc để kéo dài.
            ctx.strokeStyle = ctx.fillStyle;
            ctx.lineWidth = this.size / 2;
            ctx.stroke();
        }
        ctx.globalAlpha = 1; // Reset alpha.
    }
}

// Class cho Firework (cải tiến với multi-burst và loại).
class Firework {
    constructor() { // Constructor.
        this.x = Math.random() * canvas.width; // X ngẫu nhiên.
        this.y = canvas.height; // Từ dưới.
        this.vy = -Math.random() * 6 - 12; // Tốc độ lên nhanh hơn (12-18).
        this.explosionHeight = Math.random() * (canvas.height / 3) + canvas.height / 3; // Nổ giữa cao hơn.
        this.color = getRandomColor(); // Màu random.
        this.exploded = false; // Chưa nổ.
        this.trailParticles = []; // Particles cho trail (khói thực hơn).
        this.burstCount = 0; // Đếm burst (cho multi-burst).
        this.maxBursts = Math.floor(Math.random() * 2) + 1; // 1-2 bursts.
        this.type = ['burst', 'heart', 'willow'][Math.floor(Math.random() * 3)]; // Loại ngẫu nhiên: burst tròn, heart, willow.
    }

    update() { // Cập nhật.
        if (!this.exploded) {
            this.y += this.vy; // Di chuyển lên.
            // Thêm trail particles (khói).
            if (Math.random() < 0.5) {
                const trailVx = (Math.random() - 0.5) * 2; // Lan tỏa nhẹ.
                const trailVy = Math.random() * 1; // Bốc lên nhẹ.
                this.trailParticles.push(new Particle(this.x, this.y, trailVx, trailVy, {r:200, g:200, b:200}, 2, 30, 'circle'));
            }
            // Cập nhật trail particles.
            this.trailParticles = this.trailParticles.filter(p => p.life > 0);
            this.trailParticles.forEach(p => p.update());
            if (this.y <= this.explosionHeight) {
                this.explode(); // Nổ lần đầu.
            }
        } else if (this.burstCount < this.maxBursts) {
            // Multi-burst: nổ thêm sau 0.5-1s.
            if (Math.random() < 0.01) {
                this.explode(true); // Nổ phụ (nhỏ hơn).
            }
        }
    }

    draw() { // Vẽ.
        if (!this.exploded) {
            // Vẽ rocket.
            ctx.beginPath();
            ctx.arc(this.x, this.y, 3, 0, Math.PI * 2);
            ctx.fillStyle = `rgb(${this.color.r}, ${this.color.g}, ${this.color.b})`;
            ctx.fill();
            // Vẽ trail particles.
            this.trailParticles.forEach(p => p.draw());
        }
    }

    explode(isSecondary = false) { // Hàm nổ, thêm loại shape.
        this.exploded = !isSecondary; // Nếu phụ thì không set exploded.
        this.burstCount++;
        const particleCount = isSecondary ? Math.random() * 50 + 50 : Math.random() * 150 + 150; // Phụ ít hơn.
        const colors = [ // Màu đa dạng.
            {r: 255, g: 69, b: 0}, // Cam
            {r: 0, g: 255, b: 127}, // Xanh ngọc
            {r: 255, g: 215, b: 0}, // Vàng
            {r: 138, g: 43, b: 226}, // Tím
            {r: 30, g: 144, b: 255} // Xanh dương
        ];
        for (let i = 0; i < particleCount; i++) {
            let angle = Math.random() * Math.PI * 2;
            let speed = (isSecondary ? Math.random() * 3 + 1 : Math.random() * 6 + 3); // Tốc độ.
            if (this.type === 'heart') { // Hình trái tim: điều chỉnh angle và speed.
                const t = angle;
                const heartX = 16 * Math.pow(Math.sin(t), 3);
                const heartY = -(13 * Math.cos(t) - 5 * Math.cos(2 * t) - 2 * Math.cos(3 * t) - Math.cos(4 * t));
                angle = Math.atan2(heartY, heartX);
                speed *= 0.1; // Nhỏ hơn.
            } else if (this.type === 'willow') { // Willow: gravity mạnh, line shape.
                speed *= 0.5;
                this.gravity = 0.1; // Rũ xuống.
            }
            const vx = Math.cos(angle) * speed;
            const vy = Math.sin(angle) * speed;
            const color = colors[Math.floor(Math.random() * colors.length)];
            const size = Math.random() * 3 + 1;
            const life = Math.random() * 80 + 60; // Đời dài hơn.
            const pType = this.type === 'willow' ? 'line' : (Math.random() < 0.1 ? 'star' : 'circle'); // 10% star.
            const p = new Particle(this.x + (isSecondary ? (Math.random() - 0.5) * 50 : 0), this.y + (isSecondary ? (Math.random() - 0.5) * 50 : 0), vx, vy, color, size, life, pType);
            p.originalLife = life; // Lưu để easing.
            p.originalSize = size; // Lưu để sparkling.
            particles.push(p);
        }
        // Phát âm thanh.
        const audio = audioPool[audioIndex];
        audio.volume = isSecondary ? 0.6 : 1; // Phụ nhỏ hơn.
        audio.currentTime = 0;
        audio.play();
        audioIndex = (audioIndex + 1) % audioPool.length; // Luân phiên.
    }
}

// Hàm animation loop.
function animate() {
    requestAnimationFrame(animate); // Loop 60fps.
    ctx.fillStyle = 'rgba(0, 0, 0, 0.15)'; // Fade mạnh hơn để glow.
    ctx.fillRect(0, 0, canvas.width, canvas.height); // Xóa dần.

    // Cập nhật và vẽ fireworks.
    fireworks = fireworks.filter(fw => !fw.exploded || fw.burstCount < fw.maxBursts);
    fireworks.forEach(fw => {
        fw.update();
        fw.draw();
    });

    // Cập nhật và vẽ particles.
    particles = particles.filter(p => p.life > 0);
    particles.forEach(p => {
        p.update();
        p.draw();
    });
}

// Tạo firework ngẫu nhiên mỗi 0.8-1.5s (nhanh hơn để sôi động).
setInterval(() => {
    fireworks.push(new Firework());
}, Math.random() * 700 + 800);

// Bắt đầu animation.
animate();