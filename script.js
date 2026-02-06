const audioFileInput = document.getElementById("audioFile");
const statusText = document.getElementById("status");
const playOriginalButton = document.getElementById("playOriginal");
const playReversedButton = document.getElementById("playReversed");
const stopButton = document.getElementById("stop");
const progressFill = document.getElementById("progressFill");
const timeDisplay = document.getElementById("time");

let audioContext;
let originalBuffer;
let reversedBuffer;
let sourceNode;
let startTime = 0;
let animationFrame;

const formatTime = (seconds) => {
  if (!Number.isFinite(seconds)) {
    return "00:00";
  }
  const minutes = Math.floor(seconds / 60);
  const remaining = Math.floor(seconds % 60)
    .toString()
    .padStart(2, "0");
  return `${minutes.toString().padStart(2, "0")}:${remaining}`;
};

const setStatus = (message) => {
  statusText.textContent = message;
};

const updateControls = (enabled) => {
  playOriginalButton.disabled = !enabled;
  playReversedButton.disabled = !enabled;
  stopButton.disabled = !enabled;
};

const resetPlaybackUI = () => {
  progressFill.style.width = "0%";
  timeDisplay.textContent = "00:00 / 00:00";
};

const stopPlayback = () => {
  if (sourceNode) {
    sourceNode.stop();
    sourceNode.disconnect();
    sourceNode = null;
  }
  if (animationFrame) {
    cancelAnimationFrame(animationFrame);
  }
};

const createReversedBuffer = (buffer) => {
  const reversed = audioContext.createBuffer(
    buffer.numberOfChannels,
    buffer.length,
    buffer.sampleRate
  );

  for (let channel = 0; channel < buffer.numberOfChannels; channel += 1) {
    const originalData = buffer.getChannelData(channel);
    const reversedData = reversed.getChannelData(channel);
    for (let i = 0, j = originalData.length - 1; i < originalData.length; i += 1, j -= 1) {
      reversedData[i] = originalData[j];
    }
  }

  return reversed;
};

const startPlayback = (buffer) => {
  if (!buffer) {
    return;
  }
  stopPlayback();

  sourceNode = audioContext.createBufferSource();
  sourceNode.buffer = buffer;
  sourceNode.connect(audioContext.destination);
  sourceNode.start();
  startTime = audioContext.currentTime;

  const duration = buffer.duration;

  const tick = () => {
    if (!sourceNode) {
      return;
    }
    const elapsed = audioContext.currentTime - startTime;
    const progress = Math.min(elapsed / duration, 1);
    progressFill.style.width = `${progress * 100}%`;
    timeDisplay.textContent = `${formatTime(elapsed)} / ${formatTime(duration)}`;

    if (progress < 1) {
      animationFrame = requestAnimationFrame(tick);
    } else {
      stopPlayback();
      resetPlaybackUI();
    }
  };

  animationFrame = requestAnimationFrame(tick);
};

const handleFile = async (file) => {
  if (!file) {
    return;
  }

  if (!audioContext) {
    audioContext = new (window.AudioContext || window.webkitAudioContext)();
  }

  setStatus("Loading audio...");
  updateControls(false);
  resetPlaybackUI();

  try {
    const arrayBuffer = await file.arrayBuffer();
    originalBuffer = await audioContext.decodeAudioData(arrayBuffer);
    reversedBuffer = createReversedBuffer(originalBuffer);

    setStatus(`Loaded: ${file.name} (${formatTime(originalBuffer.duration)})`);
    updateControls(true);
    timeDisplay.textContent = `00:00 / ${formatTime(originalBuffer.duration)}`;
  } catch (error) {
    console.error(error);
    setStatus("Unable to decode that file. Please try another audio file.");
    updateControls(false);
  }
};

playOriginalButton.addEventListener("click", () => {
  startPlayback(originalBuffer);
});

playReversedButton.addEventListener("click", () => {
  startPlayback(reversedBuffer);
});

stopButton.addEventListener("click", () => {
  stopPlayback();
  resetPlaybackUI();
});

audioFileInput.addEventListener("change", (event) => {
  const [file] = event.target.files;
  if (file) {
    handleFile(file);
  }
});

window.addEventListener("beforeunload", () => {
  stopPlayback();
  if (audioContext) {
    audioContext.close();
  }
});
