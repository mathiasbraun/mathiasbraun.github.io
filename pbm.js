(function () {
    var canvas = document.getElementById('pbm');
    if (!canvas || !canvas.getContext) return;

    var p = 3;
    var beta = 1 / (2 * p - 2);
    var q = (p - 2) / p * Math.pow(beta, 1 / (p - 1));
    var power = (p - 1) / (p - 2);
    var alpha = (p - 2) / (p - 1);

    function mass(C) {
        var R = Math.pow(C / q, (p - 1) / p);
        var sum = 0;
        var n = 2000;
        for (var i = 0; i < n; i++) {
            var r = (i + 0.5) / n * R;
            sum += Math.pow(C - q * Math.pow(r, p / (p - 1)), power);
        }
        return 2 * sum * R / n;
    }

    var low = 0.01;
    var high = 10;
    for (var it = 0; it < 60; it++) {
        var mid = (low + high) / 2;
        if (mass(mid) > 1) high = mid;
        else low = mid;
    }
    var C = low;
    var R = Math.pow(C / q, (p - 1) / p);

    var M = 150;
    var dx = R / (M + 0.5);
    var size = 2 * M + 1;

    function g(r) {
        return Math.max(0, C - q * Math.pow(r, p / (p - 1)));
    }
    function density(r) {
        return Math.pow(g(r), power);
    }
    function diffusivity(r) {
        return Math.pow(beta * r, alpha) * g(r);
    }

    var weight = [];
    var up = [];
    var down = [];
    var total = 0;
    var j;
    for (j = 0; j < size; j++) {
        var x = (j - M) * dx;
        var f = density(Math.abs(x));
        weight.push(f);
        total += f;
        var right = Math.abs(x + dx / 2);
        var left = Math.abs(x - dx / 2);
        up.push(j < size - 1 ? density(right) * diffusivity(right) / (f * dx * dx) : 0);
        down.push(j > 0 ? density(left) * diffusivity(left) / (f * dx * dx) : 0);
    }

    function random(s) {
        return function () {
            s = (s + 0x6D2B79F5) | 0;
            var t = Math.imul(s ^ (s >>> 15), 1 | s);
            t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
            return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
        };
    }

    var steps = 1200;

    function simulate(seed) {
        var next = random(seed);
        var target = next() * total;
        var state = 0;
        var run = weight[0];
        while (run < target && state < size - 1) run += weight[++state];

        var path = [0];
        for (var i = 1; i <= steps; i++) {
            var t = i / steps;
            if (i > 1) {
                var left = Math.log(i / (i - 1));
                while (true) {
                    var rate = up[state] + down[state];
                    var wait = -Math.log(1 - next()) / rate;
                    if (wait > left) break;
                    left -= wait;
                    state += next() * rate < up[state] ? 1 : -1;
                }
            }
            path.push(Math.pow(t, beta) * (state - M) * dx);
        }
        return path;
    }

    function bundle(s) {
        var list = [];
        for (var n = 0; n < 15; n++) list.push(simulate(s + 7919 * n));
        return list;
    }

    var seed = 11;
    var paths = bundle(seed);
    var shown = steps;
    var frame = 0;
    var drawnWidth = 0;

    function draw() {
        var width = canvas.clientWidth;
        var height = canvas.clientHeight;
        if (!width) return;
        drawnWidth = width;
        var ratio = window.devicePixelRatio || 1;
        canvas.width = width * ratio;
        canvas.height = height * ratio;

        var ctx = canvas.getContext('2d');
        ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
        ctx.clearRect(0, 0, width, height);

        var style = getComputedStyle(canvas);
        var base = style.getPropertyValue('--muted').trim();
        var accent = style.getPropertyValue('--accent').trim();

        var pad = 4;
        var scale = (height / 2 - pad) / R;
        function X(i) { return pad + i / steps * (width - 2 * pad); }
        function Y(v) { return height / 2 - v * scale; }

        var i;
        ctx.beginPath();
        for (i = 0; i <= steps; i += 4) ctx.lineTo(X(i), Y(R * Math.pow(i / steps, beta)));
        for (i = steps; i >= 0; i -= 4) ctx.lineTo(X(i), Y(-R * Math.pow(i / steps, beta)));
        ctx.closePath();
        ctx.fillStyle = base;
        ctx.globalAlpha = 0.09;
        ctx.fill();

        function trace(path) {
            ctx.beginPath();
            for (var n = 0; n <= shown; n++) ctx.lineTo(X(n), Y(path[n]));
            ctx.stroke();
        }

        ctx.lineJoin = 'round';
        ctx.strokeStyle = base;
        ctx.globalAlpha = 0.28;
        ctx.lineWidth = 0.7;
        paths.slice(1).forEach(trace);

        var path = paths[0];
        ctx.globalAlpha = 1;
        ctx.strokeStyle = accent;
        ctx.fillStyle = accent;
        ctx.lineWidth = 1.5;
        trace(path);
        ctx.beginPath();
        ctx.arc(X(shown), Y(path[shown]), 2.8, 0, 2 * Math.PI);
        ctx.fill();
    }

    function animate() {
        window.cancelAnimationFrame(frame);
        if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
            shown = steps;
            draw();
            return;
        }
        var start = null;
        frame = window.requestAnimationFrame(function tick(now) {
            if (start === null) start = now;
            shown = Math.min(steps, Math.round((now - start) / 2200 * steps));
            draw();
            if (shown < steps) frame = window.requestAnimationFrame(tick);
        });
    }

    canvas.addEventListener('click', function () {
        seed = Math.floor(Math.random() * 1e9);
        paths = bundle(seed);
        animate();
    });
    window.addEventListener('resize', function () {
        if (canvas.clientWidth !== drawnWidth) draw();
    });
    new MutationObserver(draw).observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] });
    window.matchMedia('(prefers-color-scheme: dark)').addEventListener('change', function () {
        window.requestAnimationFrame(draw);
    });
    draw();
})();
