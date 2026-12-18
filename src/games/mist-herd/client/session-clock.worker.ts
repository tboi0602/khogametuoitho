// A worker clock keeps the host ticking when its window stops painting.
setInterval(() => postMessage(null), 1000 / 60);

export {};
