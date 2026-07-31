import QRCode from 'qrcode';
import './style.css';

const canvas = document.querySelector('#qrCanvas');
const contentInput = document.querySelector('#qrContent');
const contentLabel = document.querySelector('#contentLabel');
const contentHint = document.querySelector('#contentHint');
const logoInput = document.querySelector('#logoInput');
const dropZone = document.querySelector('#dropZone');
const logoThumb = document.querySelector('#logoThumb');
const uploadIcon = document.querySelector('#uploadIcon');
const uploadTitle = document.querySelector('#uploadTitle');
const uploadSubtitle = document.querySelector('#uploadSubtitle');
const removeLogo = document.querySelector('#removeLogo');
const logoSize = document.querySelector('#logoSize');
const logoSizeValue = document.querySelector('#logoSizeValue');
const errorLevel = document.querySelector('#errorLevel');
const foregroundColor = document.querySelector('#foregroundColor');
const backgroundColor = document.querySelector('#backgroundColor');
const foregroundHex = document.querySelector('#foregroundHex');
const backgroundHex = document.querySelector('#backgroundHex');
const downloadButton = document.querySelector('#downloadButton');
const downloadSize = document.querySelector('#downloadSize');
const sizeLabel = document.querySelector('#sizeLabel');
const toast = document.querySelector('#toast');

let contentType = 'url';
let logoImage = null;
let logoFileName = '';
let renderTimer;

const contentModes = {
  url: {
    label: 'Website address',
    hint: 'Paste the full link you want people to visit.',
    placeholder: 'https://yourwebsite.com',
    value: 'https://example.com',
    inputType: 'url',
  },
  text: {
    label: 'Your message',
    hint: 'Add a short note, code, address, or any plain text.',
    placeholder: 'Type anything you want to share',
    value: 'A small detail makes a big impression.',
    inputType: 'text',
  },
  email: {
    label: 'Email address',
    hint: 'Scanning the code will open a new email to this address.',
    placeholder: 'hello@yourbrand.com',
    value: 'hello@example.com',
    inputType: 'email',
  },
};

function getEncodedContent() {
  const value = contentInput.value.trim();
  if (!value) return 'https://example.com';
  if (contentType === 'email') return `mailto:${value}`;
  if (contentType === 'url' && !/^([a-z][a-z\d+.-]*):/i.test(value)) return `https://${value}`;
  return value;
}

function roundedRect(ctx, x, y, width, height, radius) {
  const r = Math.min(radius, width / 2, height / 2);
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + width, y, x + width, y + height, r);
  ctx.arcTo(x + width, y + height, x, y + height, r);
  ctx.arcTo(x, y + height, x, y, r);
  ctx.arcTo(x, y, x + width, y, r);
  ctx.closePath();
}

async function drawLogo(targetCanvas, image, ratio) {
  if (!image) return;
  const ctx = targetCanvas.getContext('2d');
  const size = targetCanvas.width * ratio;
  const padding = size * 0.16;
  const badgeSize = size + padding * 2;
  const x = (targetCanvas.width - badgeSize) / 2;
  const y = (targetCanvas.height - badgeSize) / 2;

  ctx.save();
  roundedRect(ctx, x, y, badgeSize, badgeSize, badgeSize * 0.22);
  ctx.fillStyle = backgroundColor.value;
  ctx.fill();

  const imageRatio = image.naturalWidth / image.naturalHeight;
  let drawWidth = size;
  let drawHeight = size;
  if (imageRatio > 1) drawHeight = size / imageRatio;
  else drawWidth = size * imageRatio;

  const imageX = (targetCanvas.width - drawWidth) / 2;
  const imageY = (targetCanvas.height - drawHeight) / 2;
  roundedRect(ctx, x + padding, y + padding, size, size, size * 0.16);
  ctx.clip();
  ctx.drawImage(image, imageX, imageY, drawWidth, drawHeight);
  ctx.restore();
}

async function renderQRCode(targetCanvas = canvas, size = 1024) {
  const value = getEncodedContent();
  try {
    await QRCode.toCanvas(targetCanvas, value, {
      width: size,
      margin: 4,
      errorCorrectionLevel: errorLevel.value,
      color: {
        dark: foregroundColor.value,
        light: backgroundColor.value,
      },
    });
    await drawLogo(targetCanvas, logoImage, Number(logoSize.value) / 100);
    contentInput.removeAttribute('aria-invalid');
  } catch (error) {
    contentInput.setAttribute('aria-invalid', 'true');
    showToast(error.message.includes('too big') ? 'That content is too long for a QR code' : 'Could not create this QR code', true);
  }
}

function scheduleRender() {
  window.clearTimeout(renderTimer);
  renderTimer = window.setTimeout(() => renderQRCode(), 90);
}

function setContentType(type) {
  contentType = type;
  const mode = contentModes[type];
  document.querySelectorAll('.type-tab').forEach((tab) => {
    const active = tab.dataset.type === type;
    tab.classList.toggle('active', active);
    tab.setAttribute('aria-selected', String(active));
  });
  contentLabel.textContent = mode.label;
  contentHint.textContent = mode.hint;
  contentInput.placeholder = mode.placeholder;
  contentInput.type = mode.inputType;
  contentInput.value = mode.value;
  contentInput.focus();
  scheduleRender();
}

function isValidHex(value) {
  return /^#[0-9a-f]{6}$/i.test(value);
}

function bindColorPair(picker, textInput) {
  picker.addEventListener('input', () => {
    textInput.value = picker.value.toUpperCase();
    scheduleRender();
  });
  textInput.addEventListener('input', () => {
    let value = textInput.value.trim();
    if (!value.startsWith('#')) value = `#${value}`;
    if (isValidHex(value)) {
      picker.value = value;
      scheduleRender();
    }
  });
  textInput.addEventListener('blur', () => {
    if (!isValidHex(textInput.value)) textInput.value = picker.value.toUpperCase();
  });
}

function loadLogo(file) {
  if (!file) return;
  if (!file.type.startsWith('image/')) {
    showToast('Please choose an image file', true);
    return;
  }
  if (file.size > 5 * 1024 * 1024) {
    showToast('Please use an image smaller than 5 MB', true);
    return;
  }
  const reader = new FileReader();
  reader.onload = () => {
    const image = new Image();
    image.onload = () => {
      logoImage = image;
      logoFileName = file.name;
      logoThumb.querySelector('img').src = reader.result;
      logoThumb.hidden = false;
      uploadIcon.hidden = true;
      uploadTitle.textContent = file.name;
      uploadSubtitle.textContent = 'Logo added · click to replace';
      removeLogo.hidden = false;
      dropZone.classList.add('has-logo');
      scheduleRender();
    };
    image.onerror = () => showToast('This image could not be read', true);
    image.src = reader.result;
  };
  reader.readAsDataURL(file);
}

function clearLogo(event) {
  event.stopPropagation();
  logoImage = null;
  logoFileName = '';
  logoInput.value = '';
  logoThumb.hidden = true;
  logoThumb.querySelector('img').removeAttribute('src');
  uploadIcon.hidden = false;
  uploadTitle.textContent = 'Drop your logo here';
  uploadSubtitle.textContent = 'or click to browse · PNG, JPG, SVG';
  removeLogo.hidden = true;
  dropZone.classList.remove('has-logo');
  scheduleRender();
}

function showToast(message, isError = false) {
  toast.textContent = message;
  toast.classList.toggle('error', isError);
  toast.classList.add('show');
  window.setTimeout(() => toast.classList.remove('show'), 2600);
}

async function downloadQR() {
  const size = Number(downloadSize.value);
  const exportCanvas = document.createElement('canvas');
  await renderQRCode(exportCanvas, size);
  const link = document.createElement('a');
  const cleanName = logoFileName ? logoFileName.replace(/\.[^.]+$/, '').replace(/[^a-z0-9]+/gi, '-').toLowerCase() : 'branded';
  link.download = `${cleanName}-qr-code.png`;
  link.href = exportCanvas.toDataURL('image/png');
  link.click();
  showToast('QR code downloaded');
}

document.querySelectorAll('.type-tab').forEach((tab) => tab.addEventListener('click', () => setContentType(tab.dataset.type)));
contentInput.addEventListener('input', scheduleRender);
errorLevel.addEventListener('change', scheduleRender);
logoSize.addEventListener('input', () => {
  logoSizeValue.textContent = `${logoSize.value}%`;
  scheduleRender();
});

logoInput.addEventListener('change', () => loadLogo(logoInput.files[0]));
removeLogo.addEventListener('click', clearLogo);
dropZone.addEventListener('dragover', (event) => {
  event.preventDefault();
  dropZone.classList.add('dragging');
});
dropZone.addEventListener('dragleave', () => dropZone.classList.remove('dragging'));
dropZone.addEventListener('drop', (event) => {
  event.preventDefault();
  dropZone.classList.remove('dragging');
  loadLogo(event.dataTransfer.files[0]);
});

bindColorPair(foregroundColor, foregroundHex);
bindColorPair(backgroundColor, backgroundHex);
downloadSize.addEventListener('change', () => {
  sizeLabel.textContent = `${downloadSize.value} × ${downloadSize.value} px`;
});
downloadButton.addEventListener('click', downloadQR);

renderQRCode();
