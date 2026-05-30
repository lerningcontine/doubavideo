const sampleUrl = 'https://www.doubao.com/video-sharing?share_id=46137900189215234&source_type=mobile&video_id=v0269cg10004d8c65iiljht83s1vgk6g&share_scene=video_viewer';

const urlInput = document.querySelector('#urlInput');
const parseBtn = document.querySelector('#parseBtn');
const pasteBtn = document.querySelector('#pasteBtn');
const clearBtn = document.querySelector('#clearBtn');
const exampleBtn = document.querySelector('#exampleBtn');
const alertBox = document.querySelector('#alert');
const emptyView = document.querySelector('#emptyView');
const resultView = document.querySelector('#resultView');
const videoPlayer = document.querySelector('#videoPlayer');
const resultMeta = document.querySelector('#resultMeta');
const quality = document.querySelector('#quality');
const author = document.querySelector('#author');
const resolution = document.querySelector('#resolution');
const promptBox = document.querySelector('#promptBox');
const promptText = document.querySelector('#promptText');
const copyBtn = document.querySelector('#copyBtn');
const downloadBtn = document.querySelector('#downloadBtn');

let currentVideo = null;

exampleBtn.addEventListener('click', () => {
  urlInput.value = sampleUrl;
  hideAlert();
  urlInput.focus();
});

pasteBtn.addEventListener('click', async () => {
  try {
    urlInput.value = await navigator.clipboard.readText();
    hideAlert();
  } catch (error) {
    showAlert('程序未读取到剪贴板，请手动粘贴链接。');
  }
});

clearBtn.addEventListener('click', () => {
  urlInput.value = '';
  currentVideo = null;
  resetResult();
  hideAlert();
  urlInput.focus();
});

parseBtn.addEventListener('click', parseVideo);

urlInput.addEventListener('keydown', (event) => {
  if ((event.metaKey || event.ctrlKey) && event.key === 'Enter') {
    parseVideo();
  }
});

copyBtn.addEventListener('click', async () => {
  if (!currentVideo || !currentVideo.url) return;

  try {
    await navigator.clipboard.writeText(currentVideo.url);
    showAlert('视频地址已复制。', 'success');
  } catch (error) {
    showAlert('复制失败，请手动复制视频地址。');
  }
});

downloadBtn.addEventListener('click', async () => {
  if (!currentVideo || !currentVideo.downloadUrl) {
    showAlert('请先提取视频。');
    return;
  }

  downloadBtn.disabled = true;
  downloadBtn.textContent = '保存中...';

  try {
    if (window.doubaoApp && window.doubaoApp.downloadVideo) {
      const result = await window.doubaoApp.downloadVideo(currentVideo.downloadUrl);
      if (result && result.ok) {
        showAlert(`视频已保存：${result.filePath}`, 'success');
      } else if (!result || !result.canceled) {
        showAlert(result && result.message ? result.message : '视频保存失败。');
      }
      return;
    }

    window.location.href = currentVideo.downloadUrl;
  } catch (error) {
    showAlert(error.message || '视频保存失败。');
  } finally {
    downloadBtn.disabled = false;
    downloadBtn.textContent = '下载视频';
  }
});

async function parseVideo() {
  const url = urlInput.value.trim();
  if (!url) {
    showAlert('请先粘贴豆包分享链接。');
    return;
  }

  setLoading(true);
  hideAlert();

  try {
    const response = await fetch('/api/parse', {
      method: 'POST',
      headers: {
        'content-type': 'application/json',
      },
      body: JSON.stringify({ url }),
    });
    const payload = await response.json();

    if (!response.ok) {
      throw new Error(payload.message || '解析失败，请稍后再试。');
    }

    if (!payload.video || !payload.video.url) {
      throw new Error('没有解析到视频地址，可能链接已过期。');
    }

    renderResult(payload.video);
  } catch (error) {
    resetResult();
    showAlert(error.message || '网络异常，请稍后再试。');
  } finally {
    setLoading(false);
  }
}

function renderResult(video) {
  currentVideo = video;
  emptyView.hidden = true;
  resultView.hidden = false;

  videoPlayer.src = video.streamUrl || video.downloadUrl || video.url;
  videoPlayer.poster = video.posterUrl || '';
  quality.textContent = video.definition || 'MP4';
  resultMeta.textContent = '已获取可播放视频';
  author.textContent = video.nickname || '未命名';
  resolution.textContent = video.width && video.height ? `${video.width} x ${video.height}` : '-';
  currentVideo.downloadUrl = video.downloadUrl || `/api/download?url=${encodeURIComponent(video.url)}`;

  if (video.prompt) {
    promptText.textContent = video.prompt;
    promptBox.hidden = false;
  } else {
    promptText.textContent = '';
    promptBox.hidden = true;
  }
}

function resetResult() {
  emptyView.hidden = false;
  resultView.hidden = true;
  videoPlayer.removeAttribute('src');
  videoPlayer.load();
}

function setLoading(loading) {
  parseBtn.disabled = loading;
  parseBtn.textContent = loading ? '解析中...' : '提取视频';
}

function showAlert(text, type = 'error') {
  alertBox.textContent = text;
  alertBox.hidden = false;
  alertBox.style.color = type === 'success' ? '#0d7a46' : '#a21e28';
  alertBox.style.background = type === 'success' ? '#e9f8f0' : '#fff1f1';
  alertBox.style.borderColor = type === 'success' ? '#ccebdc' : '#ffd8d8';
}

function hideAlert() {
  alertBox.hidden = true;
}
