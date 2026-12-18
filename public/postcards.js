window.setupPostcards = function ({ RACES, N, editStop, deleteStop }) {
  const $ = selector => document.querySelector(selector);
  const canvas = $('#storyCanvas'), ctx = canvas.getContext('2d');
  const modal = $('#modal'), form = $('#postcardForm'), photoInput = $('#cardPhoto');
  const cityInput = $('#cardCity'), dateInput = $('#cardDate');
  const paceInput = $('#cardPace'), messageInput = $('#cardMessage');
  const photoTarget = $('#photoTarget'), photoTargetLabel = $('#photoTargetLabel');
  const status = $('#cardStatus');
  const savedCardsStatus = $('#savedCardsStatus'), editor = $('#postcardEditor');
  const legacy = $('#legacyPostcard'), legacyImage = $('#legacyImage');
  const downloadCard = $('#downloadCard'), shareCard = $('#shareCard');
  const videoToggle = $('#videoToggle');
  const videoToggleIcon = $('#videoToggleIcon');
  const maxMediaBytes = 10 * 1024 * 1024;
  // Postal codes identify the city centre, rather than a specific race address.
  const places = [
    { zip: '85951', accent: '#d9b21a', light: '#ebddc2', landmark: 'LUXOR · EGYPT', art: 'M5 110 L46 43 L87 110 Z M36 110 L78 32 L120 110 Z M46 43 L53 55 M78 32 L85 45 M128 110 L128 48 L185 48 L185 110 M124 48 L189 48 M136 48 L136 27 L151 27 L151 48 M162 48 L162 27 L177 27 L177 48 M137 110 L137 65 L149 65 L149 110 M164 110 L164 65 L176 65 L176 110 M192 110 L192 38 L195 20 L198 38 L198 110 M5 110 L200 110' },
    { zip: '9000-014', accent: '#1c8271', light: '#c2ebe4', landmark: 'FUNCHAL · MADEIRA', art: 'M5 110 L35 55 L55 77 L88 25 L122 73 L145 40 L195 110 M5 110 Q30 95 55 110 T105 110 T155 110 T205 110 M40 105 L40 80 L55 70 L70 80 L70 105 M46 105 L46 87 L63 87 L63 105' },
    { zip: '44121', accent: '#c74a91', light: '#efc7db', landmark: 'CASTELLO ESTENSE', art: 'M10 100 L10 35 L50 35 L50 100 M150 100 L150 35 L190 35 L190 100 M50 100 L50 52 L150 52 L150 100 M8 35 L8 25 L18 25 L18 32 L28 32 L28 25 L38 25 L38 32 L52 32 L52 35 M148 35 L148 25 L158 25 L158 32 L168 32 L168 25 L178 25 L178 32 L192 32 L192 35 M85 100 L85 78 Q100 58 115 78 L115 100 M20 52 L20 67 M35 52 L35 67 M165 52 L165 67 M180 52 L180 67 M5 108 Q30 102 55 108 T105 108 T155 108 T205 108' },
    { zip: '00100', accent: '#b63b2b', light: '#ebc7c2', landmark: 'KOLOSEUM', art: 'M10 110 L10 55 Q100 15 190 55 L190 110 M10 75 Q100 43 190 75 M10 95 Q100 67 190 95 M30 68 L30 55 M55 61 L55 48 M80 56 L80 43 M105 55 L105 42 M130 57 L130 44 M155 62 L155 49 M175 68 L175 55 M30 92 L30 78 M55 86 L55 71 M80 82 L80 67 M105 81 L105 66 M130 83 L130 68 M155 88 L155 73 M175 94 L175 79' },
    { zip: '811 01', accent: '#356ad4', light: '#c2cfeb', landmark: 'BRATISLAVSKÝ HRAD', art: 'M25 110 L25 50 L175 50 L175 110 M35 50 L35 25 L55 25 L55 50 M145 50 L145 25 L165 25 L165 50 M31 25 L45 8 L59 25 M141 25 L155 8 L169 25 M75 110 L75 75 L125 75 L125 110 M5 110 L195 110' },
    { zip: '110 00', accent: '#981b4f', light: '#ebc2d3', landmark: 'KARLOV MOST', art: 'M5 105 Q35 80 65 105 Q100 78 135 105 Q165 80 195 105 M5 78 L195 78 M20 78 L20 35 L42 35 L42 78 M16 35 L31 10 L46 35 M155 78 L155 45 L178 45 L178 78 M151 45 L166 18 L182 45 M65 78 L65 62 M100 78 L100 57 M135 78 L135 62' },
    { zip: '974 01', accent: '#2c7238', light: '#c4e8ca', landmark: 'HODINOVÁ VEŽA', art: 'M10 110 L10 75 L55 75 L55 110 M145 110 L145 75 L190 75 L190 110 M70 110 L70 40 L130 40 L130 110 M65 40 L100 12 L135 40 M100 12 L100 3 M100 52 A13 13 0 1 0 100 78 A13 13 0 1 0 100 52 M100 55 L100 65 L108 69 M90 110 L90 88 L110 88 L110 110' },
    { zip: '602 00', accent: '#ef7234', light: '#ebcfc2', landmark: 'PETROV · BRNO', art: 'M20 110 L20 75 L65 75 L65 110 M135 110 L135 75 L180 75 L180 110 M65 110 L65 48 L135 48 L135 110 M60 48 L75 35 L125 35 L140 48 M72 35 L72 25 L82 25 L82 35 M69 25 L77 3 L85 25 M118 35 L118 25 L128 25 L128 35 M115 25 L123 3 L131 25 M88 110 L88 78 Q100 60 112 78 L112 110 M5 110 L195 110' },
    { zip: '015 01', accent: '#739c21', light: '#ddebc2', landmark: 'RAJECKÁ DOLINA', art: 'M5 110 L48 50 L68 73 L100 20 L140 80 L160 54 L195 110 M30 110 L30 86 M20 94 L30 72 L40 94 M163 110 L163 85 M151 94 L163 68 L175 94 M76 110 L76 95 L100 78 L124 95 L124 110' },
    { zip: '702 00', accent: '#49a3ab', light: '#c6e4e7', landmark: 'DOLNÍ VÍTKOVICE', art: 'M10 110 L10 70 L55 70 L55 110 M25 70 L25 30 L40 30 L40 70 M80 110 L80 40 L125 40 L125 110 M75 40 L102 15 L130 40 M145 110 L145 60 L190 60 L190 110 M160 60 L160 20 L175 20 L175 60 M5 110 L195 110' },
    { zip: '040 01', accent: '#31238b', light: '#c7c2eb', landmark: 'DÓM SV. ALŽBETY', art: 'M20 110 L20 34 L50 34 L50 110 M16 34 L35 12 L54 34 M35 12 L35 3 M50 110 L50 62 L135 62 L135 110 M50 62 L92 32 L135 62 M135 110 L135 48 L165 48 L165 110 M131 48 L150 30 L169 48 M70 110 L70 83 Q77 69 84 83 L84 110 M101 110 L101 83 Q108 69 115 83 L115 110 M27 48 L27 60 M43 48 L43 60 M143 62 L143 75 M157 62 L157 75 M10 110 L190 110' },
    { zip: '60311', accent: '#9449ca', light: '#dac2eb', landmark: 'FRANKFURT SKYLINE', art: 'M5 110 L5 75 L30 75 L30 45 L50 45 L50 110 M60 110 L60 30 L78 30 L78 110 M69 30 L69 8 M88 110 L88 55 L110 55 L110 110 M120 110 L120 20 L145 20 L145 110 M155 110 L155 65 L180 65 L180 110 M190 110 L190 48 L200 48' },
    { zip: '105 58', accent: '#008b9b', light: '#c2e6e9', landmark: 'AKROPOLA', art: 'M10 110 L190 110 M20 100 L180 100 M30 90 L170 90 M35 38 L100 10 L165 38 Z M42 45 L158 45 M48 45 L48 90 M66 45 L66 90 M84 45 L84 90 M102 45 L102 90 M120 45 L120 90 M138 45 L138 90 M155 45 L155 90' },
    { zip: '036 01', accent: '#77a867', light: '#d1e1cb', landmark: 'MALÁ FATRA · MARTIN', art: 'M5 110 L40 58 L60 78 L100 18 L140 76 L160 50 L195 110 M75 55 L100 18 L125 55 L112 48 L100 55 L88 48 Z M40 110 L40 90 L70 90 L70 110 M35 90 L55 75 L75 90' }
  ];
  const finish = { zip: '', accent: '#405c89', light: '#c9d8e9', landmark: 'CIEĽOVÁ ROVINKA', art: 'M25 110 L25 20 L175 20 L175 110 M25 20 L175 20 M25 45 L175 45 M50 20 L50 45 M75 20 L75 45 M100 20 L100 45 M125 20 L125 45 M150 20 L150 45' };
  const addedPlace = { ...finish, landmark: 'BEŽECKÁ ZASTÁVKA' };
  let openId = null, opener = null, photo = null, photoSource = null, place = finish, photoVersion = 0, isAddedStop = false;
  let galleryVersion = 0, modalVersion = 0, downloadURL = null, shareFile = null, sharePng = null, shareVersion = 0, shareTimer;
  let videoURL = null, previewFrame = null, exporting = null;
  let crop = { x: 50, y: 50, zoom: 1 }, moved = false;
  const pointers = new Map(), pointerStarts = new Map();

  function landmark(ctx, x, y, width, color) {
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(width / 200, width / 200);
    ctx.strokeStyle = color;
    ctx.lineWidth = 3;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.stroke(new Path2D(place.art));
    ctx.restore();
  }

  function wrapMessage(ctx, text, width) {
    const result = [];
    for (const paragraph of text.split(/\r\n|\r|\n/)) {
      let line = '';
      for (const word of paragraph.trim().split(/\s+/).filter(Boolean)) {
        const combined = line ? `${line} ${word}` : word;
        if (ctx.measureText(combined).width <= width) {
          line = combined;
          continue;
        }
        if (line) result.push(line);
        line = '';
        for (const character of word) {
          if (line && ctx.measureText(line + character).width > width) {
            result.push(line);
            line = '';
          }
          line += character;
        }
      }
      result.push(line);
    }
    return result;
  }

  function draw(includeMessage = document.activeElement !== messageInput, target = ctx, media = photo) {
    const ctx = target;
    const background = ctx.createLinearGradient(0, 0, 1080, 1920);
    background.addColorStop(0, place.accent);
    background.addColorStop(1, '#101725');
    ctx.fillStyle = background;
    ctx.fillRect(0, 0, 1080, 1920);
    const shade = ctx.createLinearGradient(0, 0, 0, 1920);
    shade.addColorStop(0, 'rgba(10,15,24,.75)');
    shade.addColorStop(.32, 'rgba(10,15,24,.16)');
    shade.addColorStop(.52, 'rgba(10,15,24,.55)');
    shade.addColorStop(.78, 'rgba(10,15,24,.78)');
    shade.addColorStop(1, 'rgba(10,15,24,.93)');
    ctx.fillStyle = shade;
    ctx.fillRect(0, 0, 1080, 1920);
    landmark(ctx, -100, 1100, 1150, 'rgba(255,255,255,.12)');

    ctx.save();
    ctx.translate(540, 840);
    ctx.rotate(-.035);
    ctx.shadowColor = 'rgba(10,15,24,.3)';
    ctx.shadowBlur = 28;
    ctx.shadowOffsetY = 12;
    ctx.fillStyle = '#fff';
    ctx.fillRect(-465, -385, 930, 770);
    ctx.shadowColor = 'transparent';
    if (media) {
      const mediaWidth = media.videoWidth || media.naturalWidth, mediaHeight = media.videoHeight || media.naturalHeight;
      const scale = Math.max(870 / mediaWidth, 650 / mediaHeight) * crop.zoom;
      const width = 870 / scale, height = 650 / scale;
      ctx.drawImage(media, (mediaWidth - width) * crop.x / 100,
        (mediaHeight - height) * crop.y / 100,
        width, height, -435, -355, 870, 650);
    } else {
      ctx.fillStyle = place.light;
      ctx.fillRect(-435, -355, 870, 650);
      landmark(ctx, -170, -160, 340, place.accent);
      ctx.fillStyle = place.accent;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'top';
      ctx.font = '700 48px Caveat, cursive';
      ctx.fillText('Sem patrí tvoja fotka alebo video ♡', 0, 70);
    }
    ctx.restore();

    ctx.textBaseline = 'top';
    ctx.textAlign = 'left';
    ctx.fillStyle = '#fff';
    ctx.font = '800 25px Nunito, sans-serif';
    ctx.textAlign = 'right';
    ctx.fillText("ŠIMI'S RUNNING DIARY", 1000, 90);
    ctx.textAlign = 'left';
    ctx.font = '800 150px Nunito, sans-serif';
    ctx.fillText(cityInput.value, 80, 155, 920);
    ctx.font = '800 29px Nunito, sans-serif';
    ctx.fillText(dateInput.value, 84, 335, 650);

    ctx.fillStyle = 'rgba(255,255,255,.7)';
    ctx.font = '800 23px Nunito, sans-serif';
    ctx.fillText('VZDIALENOSŤ', 84, 1320);
    ctx.fillText('TEMPO / KM', 580, 1320);
    ctx.fillStyle = '#fff';
    ctx.font = '800 66px Nunito, sans-serif';
    ctx.fillText(isAddedStop ? '—' : '42,195', 84, 1355);
    ctx.font = '800 27px Nunito, sans-serif';
    ctx.fillText('KM', 355, 1390);
    ctx.font = '800 66px Nunito, sans-serif';
    ctx.fillText(paceInput.value || '—:—', 580, 1355, 400);

    ctx.fillStyle = 'rgba(255,255,255,.7)';
    ctx.font = '800 23px Nunito, sans-serif';
    ctx.fillText('POZDRAV Z CIEĽA', 84, 1460);
    ctx.fillStyle = '#fff';
    const maxLines = Math.max(4, messageInput.value.split(/\r\n|\r|\n/).length);
    const lineHeight = 160 / maxLines;
    let fontSize = Math.min(34, 34 * lineHeight / 40), messageLines;
    do {
      ctx.font = `600 ${fontSize}px Caveat, cursive`;
      messageLines = wrapMessage(ctx, messageInput.value, 590);
      if (messageLines.length <= maxLines || fontSize <= 1) break;
      fontSize = Math.max(1, fontSize - 1);
    } while (true);
    messageInput.style.setProperty('--message-font-size', `${fontSize / 10.8}cqi`);
    messageInput.style.setProperty('--message-line-height', `${lineHeight / 10.8}cqi`);
    const ruleHeight = Math.min(2, lineHeight / 8);
    ctx.fillStyle = 'rgba(255,255,255,.55)';
    for (let i = 1; i <= maxLines; i++) {
      ctx.fillRect(84, 1500 + i * lineHeight - ruleHeight, 590, ruleHeight);
    }
    ctx.fillStyle = '#fff';
    if (includeMessage) {
      messageLines.forEach((line, index) => ctx.fillText(line, 84, 1500 + index * lineHeight));
    }

    ctx.save();
    ctx.translate(785, 1430);
    ctx.rotate(.09);
    ctx.strokeStyle = 'rgba(255,255,255,.85)'; ctx.lineWidth = 4; ctx.setLineDash([5, 9]);
    ctx.strokeRect(0, 0, 190, 225); ctx.setLineDash([]);
    landmark(ctx, 10, 43, 170, 'rgba(255,255,255,.9)');
    ctx.fillStyle = '#fff'; ctx.textAlign = 'center';
    ctx.font = '800 16px Nunito, sans-serif'; ctx.fillText(place.landmark, 100, 17, 170);
    ctx.font = '800 18px Nunito, sans-serif'; ctx.fillText(isAddedStop ? 'BEH' : '42,195 KM', 95, 190);
    ctx.restore();
    ctx.save();
    ctx.translate(795, 1650); ctx.rotate(-.18);
    ctx.strokeStyle = 'rgba(255,255,255,.85)'; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.arc(0, 0, 55, 0, Math.PI * 2); ctx.stroke();
    ctx.fillStyle = '#fff'; ctx.textAlign = 'center';
    ctx.font = '800 17px Nunito, sans-serif'; ctx.fillText(isAddedStop ? 'BEH' : 'MARATÓN', 0, -18);
    ctx.font = '700 23px Caveat, cursive'; ctx.fillText('2027', 0, 7);
    ctx.restore();
    if (place.zip) {
      ctx.fillStyle = '#fff'; ctx.font = '600 42px Caveat, cursive';
      ctx.fillText(place.zip, 790, 1710, 190);
      ctx.font = '800 16px Nunito, sans-serif'; ctx.fillText('PSČ', 790, 1685);
    }
    ctx.font = '700 38px Caveat, cursive';
    ctx.fillText('s láskou, Šimi ♡', 84, 1700);
  }

  function canvasBlob(target = canvas) {
    return new Promise((resolve, reject) => target.toBlob(blob => {
      if (blob) resolve(blob); else reject(new Error('Pohľadnicu sa nepodarilo vytvoriť.'));
    }, 'image/png'));
  }

  async function check(response) {
    if (response.status === 401) throw new Error('Denník je zamknutý. Obnov stránku a zadaj heslo.');
    if (response.status === 413) throw new Error('Pohľadnica je príliš veľká. Skús inú fotku alebo video (najviac 10 MB).');
    if (!response.ok) throw new Error('Niečo sa nepodarilo. Skontroluj pripojenie a skús znova.');
    return response;
  }

  function clearMedia() {
    if (exporting) exporting.abort();
    if (previewFrame !== null) cancelAnimationFrame(previewFrame);
    previewFrame = null;
    if (videoURL) {
      photo?.pause();
      URL.revokeObjectURL(videoURL);
      videoURL = null;
    }
    videoToggle.hidden = true;
    setVideoTogglePlaying(false);
    photo = null; photoSource = null;
  }

  function loadMedia(source, current, onLoad, onError) {
    const isVideo = typeof source.type === 'string' && source.type.startsWith('video/');
    const media = isVideo ? document.createElement('video') : new Image();
    const url = URL.createObjectURL(source);
    const loaded = () => {
      if (!current()) { URL.revokeObjectURL(url); return; }
      if (isVideo && (Number.isNaN(media.duration) || media.duration <= 0 || !media.videoWidth || !media.videoHeight)) {
        URL.revokeObjectURL(url); onError(); return;
      }
      if (isVideo) {
        videoURL = url;
        videoToggle.hidden = false;
        const animate = () => {
          if (photo !== media) return;
          draw();
          previewFrame = requestAnimationFrame(animate);
        };
        previewFrame = requestAnimationFrame(animate);
      } else URL.revokeObjectURL(url);
      photo = media; photoSource = source;
      onLoad();
      if (isVideo) media.play().catch(() => {
        if (photo === media) status.textContent = 'Video spustíš tlačidlom Prehrať so zvukom.';
      });
    };
    media.onerror = () => { URL.revokeObjectURL(url); if (current()) onError(); };
    if (isVideo) {
      media.muted = true; media.loop = true; media.playsInline = true; media.preload = 'auto';
      media.onloadeddata = loaded;
    } else media.onload = loaded;
    media.src = url;
  }

  function setVideoTogglePlaying(playing) {
    const label = playing ? 'Pozastaviť video' : 'Prehrať so zvukom';
    videoToggle.setAttribute('aria-label', label);
    videoToggle.setAttribute('title', label);
    videoToggleIcon.setAttribute('d', playing ? 'M7 5h3v14H7z M14 5h3v14h-3z' : 'M8 5v14l11-7z');
  }

  videoToggle.addEventListener('click', () => {
    if (!videoURL) return;
    if (!photo.paused && !photo.muted) {
      photo.pause(); setVideoTogglePlaying(false);
    } else {
      photo.muted = false;
      photo.play().then(() => { setVideoTogglePlaying(true); }, () => {
        status.textContent = 'Video sa nepodarilo prehrať.';
      });
    }
  });

  async function loadSavedCards(id) {
    const version = ++galleryVersion;
    const stop = RACES[id].id ?? id;
    editor.hidden = true; legacy.hidden = true;
    savedCardsStatus.textContent = 'Načítavam pohľadnicu…';
    try {
      const cards = await (await check(await fetch(`/api/postcards?stop=${encodeURIComponent(stop)}`))).json();
      if (version !== galleryVersion) return;
      if (!cards.length) { savedCardsStatus.textContent = ''; editor.hidden = false; return; }
      const card = cards[0], base = `/api/editable-postcards/${encodeURIComponent(stop)}/${encodeURIComponent(card.id)}`;
      const result = await fetch(base);
      if (version !== galleryVersion) return;
      if (result.status === 404) {
        legacyImage.onerror = () => {
          if (version === galleryVersion) savedCardsStatus.textContent = 'Uloženú pohľadnicu sa nepodarilo načítať. Skús to znova.';
        };
        legacyImage.src = `/api/postcards/${encodeURIComponent(stop)}/${encodeURIComponent(card.id)}`;
        legacy.hidden = false; savedCardsStatus.textContent = ''; return;
      }
      const details = await (await check(result)).json();
      const source = await (await check(await fetch(`${base}/photo`))).blob();
      if (version !== galleryVersion) return;
      loadMedia(source, () => version === galleryVersion, () => {
        cityInput.value = details.city; dateInput.value = details.date;
        paceInput.value = details.pace; messageInput.value = details.message;
        crop = { x: details.cropX, y: details.cropY, zoom: details.cropZoom };
        photoTarget.setAttribute('data-has-photo', ''); photoTargetLabel.textContent = 'Zmeniť fotku alebo video';
        savedCardsStatus.textContent = ''; editor.hidden = false; draw(); prepareShare();
      }, () => { savedCardsStatus.textContent = 'Uloženú fotku alebo video sa nepodarilo načítať. Skús to znova.'; });
    } catch (error) {
      if (version === galleryVersion) savedCardsStatus.textContent = error.message;
    }
  }

  $('#replaceLegacy').addEventListener('click', () => {
    legacy.hidden = true; editor.hidden = false;
  });

  function clearDownload() {
    if (downloadURL) URL.revokeObjectURL(downloadURL);
    downloadURL = null;
    downloadCard.hidden = true;
    downloadCard.removeAttribute('href');
  }

  function prepareShare() {
    const version = ++shareVersion;
    clearTimeout(shareTimer);
    shareFile = null; sharePng = null;
    shareCard.disabled = true;
    clearDownload();
    if (!photo) return;
    if (typeof File === 'undefined' || !navigator.share || !navigator.canShare) {
      status.textContent = 'Zdieľanie tu nie je dostupné. Použi ikonu stiahnutia.';
      return;
    }
    if (videoURL) {
      shareCard.disabled = false;
      status.textContent = 'Video na zdieľanie pripravíš tlačidlom zdieľania.';
      return;
    }
    shareTimer = setTimeout(async () => {
      try {
        await document.fonts.ready;
        if (version !== shareVersion) return;
        draw(true);
        const result = canvasBlob();
        draw();
        const blob = await result;
        if (version !== shareVersion) return;
        const file = new File([blob], 'pohladnica.png', { type: 'image/png' });
        if (!navigator.canShare({ files: [file] })) {
          status.textContent = 'Zdieľanie tu nie je dostupné. Použi ikonu stiahnutia.';
          return;
        }
        shareFile = file;
        shareCard.disabled = false;
      } catch (error) {
        if (version === shareVersion) status.textContent = 'Pohľadnicu sa nepodarilo pripraviť na zdieľanie. Použi ikonu stiahnutia.';
      }
    }, 150);
  }

  function postcardDetails() {
    return { city: cityInput.value, date: dateInput.value, pace: paceInput.value, message: messageInput.value,
      cropX: crop.x, cropY: crop.y, cropZoom: crop.zoom };
  }

  async function savePostcard(stop, source, blob, details) {
    const data = new FormData();
    data.append('details', JSON.stringify(details)); data.append('photo', source); data.append('png', blob);
    await check(await fetch(`/api/editable-postcards?stop=${encodeURIComponent(RACES[stop].id ?? stop)}`, { method: 'POST', body: data }));
  }

  async function compressVideo(source, audio, mimeType, signal) {
    const video = document.createElement('video'), target = document.createElement('canvas');
    const url = URL.createObjectURL(source);
    let stream, recorder, frame;
    try {
      video.playsInline = true; video.preload = 'auto';
      const loaded = new Promise((resolve, reject) => {
        video.onloadeddata = resolve;
        video.onerror = () => reject(new Error('Video sa nepodarilo načítať na kompresiu.'));
        signal.addEventListener('abort', () => reject(new Error('Príprava videa bola zrušená.')), { once: true });
      });
      video.src = url;
      await loaded;
      if (signal.aborted) throw new Error('Príprava videa bola zrušená.');
      if (!Number.isFinite(video.duration) || video.duration <= 0 || !video.videoWidth || !video.videoHeight) {
        throw new Error('Video sa nepodarilo pripraviť. Skús iný súbor.');
      }
      const videoBitsPerSecond = Math.min(2500000, Math.floor(9 * 1024 * 1024 * 8 / video.duration) - 64000);
      if (videoBitsPerSecond < 100000) throw new Error('Video je príliš dlhé na uloženie. Skús ho skrátiť.');
      const scale = Math.min(1, 1280 / Math.max(video.videoWidth, video.videoHeight));
      target.width = Math.max(2, Math.floor(video.videoWidth * scale / 2) * 2);
      target.height = Math.max(2, Math.floor(video.videoHeight * scale / 2) * 2);
      const context = target.getContext('2d');
      stream = target.captureStream(30);
      const audioSource = audio.createMediaElementSource(video);
      const destination = audio.createMediaStreamDestination();
      audioSource.connect(destination);
      destination.stream.getAudioTracks().forEach(track => stream.addTrack(track));
      recorder = new MediaRecorder(stream, { mimeType, videoBitsPerSecond, audioBitsPerSecond: 64000 });
      const chunks = [];
      const recorded = new Promise((resolve, reject) => {
        recorder.ondataavailable = event => { if (event.data.size) chunks.push(event.data); };
        recorder.onerror = () => reject(new Error('Video sa nepodarilo skomprimovať.'));
        recorder.onstop = () => resolve(new Blob(chunks, { type: mimeType.split(';')[0] }));
        video.onended = () => recorder.stop();
        video.onerror = () => reject(new Error('Video sa nepodarilo prehrať pri kompresii.'));
        signal.addEventListener('abort', () => reject(new Error('Príprava videa bola zrušená.')), { once: true });
      });
      recorder.start();
      const animate = () => {
        context.drawImage(video, 0, 0, target.width, target.height);
        frame = requestAnimationFrame(animate);
      };
      animate();
      const playing = video.play().catch(() => { throw new Error('Video sa nepodarilo prehrať pri kompresii.'); });
      const [, blob] = await Promise.all([playing, recorded]);
      if (!blob.size || blob.size > maxMediaBytes) {
        throw new Error('Video sa nepodarilo zmenšiť pod 10 MB. Skús ho skrátiť.');
      }
      return blob;
    } finally {
      if (frame !== undefined) cancelAnimationFrame(frame);
      if (recorder && recorder.state !== 'inactive') recorder.stop();
      stream?.getTracks().forEach(track => track.stop());
      video.pause(); video.removeAttribute('src'); video.load();
      URL.revokeObjectURL(url);
    }
  }

  async function renderVideo(source) {
    const AudioContext = window.AudioContext || window.webkitAudioContext;
    const target = document.createElement('canvas');
    target.width = canvas.width; target.height = canvas.height;
    const mimeType = ['video/mp4;codecs=avc1.42E01E,mp4a.40.2', 'video/mp4', 'video/webm;codecs=vp9,opus', 'video/webm;codecs=vp8,opus', 'video/webm']
      .find(type => window.MediaRecorder?.isTypeSupported(type));
    if (!mimeType || !target.captureStream || !AudioContext) {
      throw new Error('Tento prehliadač nevie vytvoriť video pohľadnicu. Skús iný prehliadač.');
    }
    const controller = new AbortController();
    exporting = controller;
    photo.pause();
    setVideoTogglePlaying(false);
    const video = document.createElement('video');
    let audio, stream, recorder, frame, url;
    try {
      audio = new AudioContext();
      const resumed = audio.resume();
      if (source.size > maxMediaBytes) {
        status.textContent = 'Zmenšujem video, počkaj do konca videa…';
        await resumed;
        source = await compressVideo(source, audio, mimeType, controller.signal);
        if (controller.signal.aborted) throw new Error('Príprava videa bola zrušená.');
        status.textContent = 'Pripravujem pohľadnicu, počkaj do konca videa…';
      }
      const audioSource = audio.createMediaElementSource(video);
      const destination = audio.createMediaStreamDestination();
      audioSource.connect(destination);
      video.playsInline = true;
      video.preload = 'auto';
      const loaded = new Promise((resolve, reject) => {
        video.onloadeddata = resolve;
        video.onerror = () => reject(new Error('Video sa nepodarilo načítať.'));
        controller.signal.addEventListener('abort', () => reject(new Error('Príprava videa bola zrušená.')), { once: true });
      });
      video.src = url = URL.createObjectURL(source);
      await Promise.all([loaded, resumed, document.fonts.ready]);
      if (controller.signal.aborted) throw new Error('Príprava videa bola zrušená.');
      draw(true, target.getContext('2d'), video);
      const png = await canvasBlob(target);
      if (controller.signal.aborted) throw new Error('Príprava videa bola zrušená.');
      stream = target.captureStream(30);
      destination.stream.getAudioTracks().forEach(track => stream.addTrack(track));
      recorder = new MediaRecorder(stream, { mimeType });
      const chunks = [];
      const recorded = new Promise((resolve, reject) => {
        recorder.ondataavailable = event => { if (event.data.size) chunks.push(event.data); };
        recorder.onerror = () => reject(new Error('Video pohľadnicu sa nepodarilo vytvoriť.'));
        recorder.onstop = () => resolve(new Blob(chunks, { type: recorder.mimeType }));
        video.onended = () => recorder.stop();
        video.onerror = () => reject(new Error('Video sa nepodarilo prehrať.'));
        controller.signal.addEventListener('abort', () => reject(new Error('Príprava videa bola zrušená.')), { once: true });
      });
      recorder.start();
      const animate = () => {
        draw(true, target.getContext('2d'), video);
        frame = requestAnimationFrame(animate);
      };
      animate();
      const playing = video.play().catch(() => {
        throw new Error('Video sa nepodarilo prehrať pri vytváraní pohľadnice.');
      });
      const [, blob] = await Promise.all([playing, recorded]);
      if (!blob.size) throw new Error('Video pohľadnicu sa nepodarilo vytvoriť.');
      return { blob, png, source, name: mimeType.startsWith('video/mp4') ? 'pohladnica.mp4' : 'pohladnica.webm' };
    } finally {
      if (frame !== undefined) cancelAnimationFrame(frame);
      if (recorder && recorder.state !== 'inactive') recorder.stop();
      stream?.getTracks().forEach(track => track.stop());
      video.pause(); video.removeAttribute('src'); video.load();
      if (url) URL.revokeObjectURL(url);
      if (audio) await audio.close();
      if (exporting === controller) exporting = null;
    }
  }

  shareCard.addEventListener('click', async () => {
    const opened = modalVersion, stop = openId, source = photoSource, details = postcardDetails();
    if (videoURL && !shareFile) {
      form.inert = true;
      status.textContent = 'Pripravujem video na zdieľanie, počkaj do konca videa…';
      try {
        const result = await renderVideo(source);
        if (opened !== modalVersion) return;
        const file = new File([result.blob], result.name, { type: result.blob.type });
        if (!navigator.canShare({ files: [file] })) throw new Error('Zdieľanie videa tu nie je dostupné. Použi ikonu stiahnutia.');
        photoSource = result.source;
        shareFile = file; sharePng = result.png;
        status.textContent = 'Video je pripravené. Opätovným stlačením tlačidla ho môžeš zdieľať.';
      } catch (error) {
        if (opened === modalVersion) status.textContent = error.message;
      } finally {
        if (opened === modalVersion) form.inert = false;
      }
      return;
    }
    const file = shareFile;
    if (!file) return;
    form.inert = true;
    shareCard.disabled = true;
    status.textContent = 'Ukladám pohľadnicu do denníka…';
    let sharing;
    try {
      sharing = navigator.share({ files: [file] }).then(() => null, error => error);
    } catch (error) {
      sharing = Promise.resolve(error);
    }
    const saving = savePostcard(stop, source, sharePng || file, details).then(() => null, error => error);
    const [shareError, saveError] = await Promise.all([sharing, saving]);
    const shareMessage = shareError && shareError.name !== 'AbortError'
      ? 'Zdieľanie sa nepodarilo. Použi ikonu stiahnutia.' : '';
    const saveMessage = saveError ? `Pohľadnicu sa nepodarilo uložiť do denníka: ${saveError.message}` : 'Pohľadnica je uložená v denníku ♡';
    if (modalVersion === opened) {
      status.textContent = [saveMessage, shareMessage].filter(Boolean).join(' ');
      form.inert = false;
      shareCard.disabled = !shareFile;
    } else if (saveError || shareMessage) {
      alert([saveError ? saveMessage : '', shareMessage].filter(Boolean).join(' '));
    }
  });

  function openStop(id, element) {
    if (id === N) { openFinish(element); return; }
    if (editStop && editStop(id)) return;
    clearMedia();
    openId = id; opener = element; photoVersion++; modalVersion++;
    form.reset();
    form.inert = false;
    resetCrop();
    const race = RACES[id];
    cityInput.value = race.city;
    dateInput.value = race.when;
    isAddedStop = (typeof race.id === 'string' && !/^\d+$/.test(race.id)) ||
      (typeof race.originalRace === 'string' && race.originalRace !== race.race);
    place = isAddedStop || (race.artCity && race.artCity !== race.city) ? addedPlace : places[race.art ?? id] || finish;
    photoTargetLabel.textContent = 'Pridať fotku alebo video';
    status.textContent = '';
    prepareShare();
    draw(); modal.hidden = false; document.body.style.overflow = 'hidden';
    loadSavedCards(id);
    modal.querySelector('.x').focus();
  }

  async function openFinish(element) {
    try {
      const progress = await (await check(await fetch('/api/finish'))).json();
      if (!progress.unlocked) {
        alert(`Cieľová obálka sa otvorí po vyplnení všetkých pohľadníc. Hotovo: ${progress.completed} / ${progress.total}.`);
        return;
      }
      opener = element;
      const finishModal = $('#finishModal');
      finishModal.hidden = false;
      document.body.style.overflow = 'hidden';
      finishModal.querySelector('[data-finish-close]').focus();
    } catch (error) { alert(error.message); }
  }

  function closeFinish() {
    $('#finishModal').hidden = true;
    document.body.style.overflow = '';
    if (opener) opener.focus();
  }

  function resetCrop() {
    crop = { x: 50, y: 50, zoom: 1 };
    pointers.clear(); pointerStarts.clear(); moved = false;
    photoTarget.removeAttribute('data-has-photo');
  }

  function photoPoint(event) {
    const rect = photoTarget.getBoundingClientRect();
    const x = event.clientX - (rect.left + rect.width / 2);
    const y = event.clientY - (rect.top + rect.height / 2);
    const angle = .035, cos = Math.cos(angle), sin = Math.sin(angle);
    return {
      x: (x * cos - y * sin) * 930 / photoTarget.offsetWidth + 465 - 30,
      y: (x * sin + y * cos) * 770 / photoTarget.offsetHeight + 385 - 30
    };
  }

  function adjustCrop(from, to, factor) {
    const mediaWidth = photo.videoWidth || photo.naturalWidth, mediaHeight = photo.videoHeight || photo.naturalHeight;
    const base = Math.max(870 / mediaWidth, 650 / mediaHeight);
    const oldWidth = 870 / (base * crop.zoom), oldHeight = 650 / (base * crop.zoom);
    const left = (mediaWidth - oldWidth) * crop.x / 100;
    const top = (mediaHeight - oldHeight) * crop.y / 100;
    crop.zoom = Math.max(1, Math.min(3, crop.zoom * factor));
    const width = 870 / (base * crop.zoom), height = 650 / (base * crop.zoom);
    const position = (start, oldSize, newSize, oldPoint, newPoint, frameSize, imageSize) => {
      const available = imageSize - newSize;
      if (available < 1e-8) return 50;
      return Math.max(0, Math.min(100, (start + oldPoint * oldSize / frameSize - newPoint * newSize / frameSize) / available * 100));
    };
    crop.x = position(left, oldWidth, width, from.x, to.x, 870, mediaWidth);
    crop.y = position(top, oldHeight, height, from.y, to.y, 650, mediaHeight);
    draw(); prepareShare();
  }

  function gesture() {
    const points = [...pointers.values()];
    if (points.length === 1) return { center: points[0], distance: 0 };
    return {
      center: { x: (points[0].x + points[1].x) / 2, y: (points[0].y + points[1].y) / 2 },
      distance: Math.hypot(points[0].x - points[1].x, points[0].y - points[1].y)
    };
  }

  function close() {
    modal.hidden = true; document.body.style.overflow = '';
    clearMedia();
    openId = null; photoVersion++; galleryVersion++; modalVersion++;
    prepareShare();
    if (opener) opener.focus();
  }

  $('#gStops').addEventListener('click', event => {
    const stop = event.target.closest('.stop');
    if (stop) { openStop(Number(stop.dataset.i), stop); return; }
    const remove = event.target.closest('.stop-delete');
    if (remove && deleteStop) deleteStop(Number(remove.dataset.i));
  });
  $('#gStops').addEventListener('keydown', event => {
    const stop = event.target.closest('.stop');
    if (stop && (event.key === 'Enter' || event.key === ' ')) {
      event.preventDefault(); openStop(Number(stop.dataset.i), stop); return;
    }
    const remove = event.target.closest('.stop-delete');
    if (remove && (event.key === 'Enter' || event.key === ' ')) {
      event.preventDefault(); if (deleteStop) deleteStop(Number(remove.dataset.i));
    }
  });
  modal.addEventListener('click', event => { if (event.target.closest('[data-close]')) close(); });
  $('#finishModal').addEventListener('click', event => { if (event.target.closest('[data-finish-close]')) closeFinish(); });
  addEventListener('keydown', event => {
    if (event.key === 'Escape' && !modal.hidden) close();
    else if (event.key === 'Escape' && !$('#finishModal').hidden) closeFinish();
  });
  [cityInput, dateInput, paceInput].forEach(input => input.addEventListener('input', () => { draw(); prepareShare(); }));
  messageInput.addEventListener('input', () => { draw(); prepareShare(); });
  messageInput.addEventListener('focus', () => draw());
  messageInput.addEventListener('blur', () => draw());
  document.fonts.ready.then(() => { if (!modal.hidden) { draw(); prepareShare(); } });
  photoTarget.addEventListener('click', event => {
    if (moved && event.detail !== 0) { moved = false; return; }
    photoInput.click();
  });
  photoTarget.addEventListener('pointerdown', event => {
    if (!photo || (event.pointerType === 'mouse' && event.button !== 0)) return;
    if (!pointers.size) moved = false;
    pointers.set(event.pointerId, photoPoint(event));
    pointerStarts.set(event.pointerId, { x: event.clientX, y: event.clientY });
    if (pointers.size > 1) moved = true;
    photoTarget.setPointerCapture(event.pointerId);
  });
  photoTarget.addEventListener('pointermove', event => {
    if (!pointers.has(event.pointerId)) return;
    const before = gesture();
    pointers.set(event.pointerId, photoPoint(event));
    const after = gesture();
    const start = pointerStarts.get(event.pointerId);
    if (Math.hypot(event.clientX - start.x, event.clientY - start.y) > 4) moved = true;
    adjustCrop(before.center, after.center, before.distance && after.distance ? after.distance / before.distance : 1);
  });
  const endPointer = event => { pointers.delete(event.pointerId); pointerStarts.delete(event.pointerId); };
  photoTarget.addEventListener('pointerup', endPointer);
  photoTarget.addEventListener('pointercancel', endPointer);
  photoTarget.addEventListener('lostpointercapture', endPointer);
  photoTarget.addEventListener('wheel', event => {
    if (!photo) return;
    event.preventDefault();
    const point = photoPoint(event);
    adjustCrop(point, point, Math.exp(-event.deltaY * .002));
  }, { passive: false });
  photoTarget.addEventListener('keydown', event => {
    if (!photo) return;
    const center = { x: 435, y: 325 };
    const moves = { ArrowLeft: [-30, 0], ArrowRight: [30, 0], ArrowUp: [0, -30], ArrowDown: [0, 30] };
    if (moves[event.key]) {
      event.preventDefault();
      const [x, y] = moves[event.key];
      adjustCrop(center, { x: center.x + x, y: center.y + y }, 1);
    } else if (['+', '=', '-', '_'].includes(event.key)) {
      event.preventDefault();
      adjustCrop(center, center, event.key === '+' || event.key === '=' ? 1.1 : 1 / 1.1);
    }
  });
  photoInput.addEventListener('change', () => {
    const version = ++photoVersion, file = photoInput.files[0];
    clearMedia(); resetCrop(); photoTargetLabel.textContent = 'Pridať fotku alebo video'; draw(); prepareShare();
    if (!file) return;
    if (file.size > maxMediaBytes && !file.type.startsWith('video/')) {
      photoInput.value = '';
      status.textContent = 'Fotka je príliš veľká. Vyber fotku do 10 MB.';
      return;
    }
    status.textContent = 'Načítavam fotku alebo video…';
    loadMedia(file, () => version === photoVersion, () => {
      photoTarget.setAttribute('data-has-photo', ''); photoTargetLabel.textContent = 'Zmeniť fotku alebo video'; status.textContent = ''; draw(); prepareShare();
    }, () => {
      photoInput.value = '';
      status.textContent = 'Fotku alebo video sa nepodarilo načítať. Skús iný súbor.';
    });
  });
  form.addEventListener('submit', async event => {
    event.preventDefault();
    if (!photo) { status.textContent = 'Najprv vyber fotku alebo video a počkaj, kým sa načíta.'; return; }
    const stop = openId, version = photoVersion, opened = modalVersion, button = $('#saveCardBtn');
    button.disabled = true; form.inert = true; status.textContent = 'Ukladám pohľadnicu…';
    try {
      const details = postcardDetails();
      let source = photoSource;
      let blob, png, name;
      if (videoURL) {
        status.textContent = 'Pripravujem video, počkaj do konca videa…';
        const result = await renderVideo(source);
        source = result.source;
        ({ blob, png, name } = result);
      } else {
        await document.fonts.ready;
        if (openId !== stop || photoVersion !== version) return;
        draw(true);
        blob = png = await canvasBlob();
        name = 'pohladnica.png';
      }
      if (openId !== stop || photoVersion !== version) return;
      photoSource = source;
      await savePostcard(stop, source, png, details);
      if (modalVersion === opened) {
        clearDownload();
        downloadURL = URL.createObjectURL(blob);
        downloadCard.href = downloadURL;
        downloadCard.download = name;
        downloadCard.hidden = false;
        downloadCard.click();
        status.textContent = 'Pohľadnica je uložená v denníku ♡ Ak sa nestiahla, použi odkaz nižšie.';
      } else {
        const url = URL.createObjectURL(blob), link = document.createElement('a');
        link.href = url; link.download = name; link.click();
        setTimeout(() => URL.revokeObjectURL(url), 60000);
      }
    } catch (error) {
      if (modalVersion === opened) status.textContent = error.message;
      else alert(error.message);
    }
    finally { button.disabled = false; if (modalVersion === opened) form.inert = false; }
  });
  $('#logoutBtn').addEventListener('click', async () => {
    try { await check(await fetch('/api/logout', { method: 'POST' })); location.replace('/'); }
    catch (error) { alert(error.message); }
  });
};
