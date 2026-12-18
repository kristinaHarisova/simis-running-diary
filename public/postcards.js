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
  // Postal codes identify the city centre, rather than a specific race address.
  const places = [
    { zip: '85951', accent: '#a34c32', light: '#f5bd80', landmark: 'CHRÁM V LUXORE', art: 'M15 110 L15 35 L35 35 L35 110 M22 35 L25 10 L28 35 M55 110 L55 45 L145 45 L145 110 M65 45 L65 20 L85 20 L85 45 M115 45 L115 20 L135 20 L135 45 M75 110 L75 62 L90 62 L90 110 M110 110 L110 62 L125 62 L125 110 M165 110 L165 35 L185 35 L185 110 M172 35 L175 10 L178 35' },
    { zip: '9000-014', accent: '#167c77', light: '#b7dec0', landmark: 'FUNCHAL · MADEIRA', art: 'M5 110 L35 55 L55 77 L88 25 L122 73 L145 40 L195 110 M5 110 Q30 95 55 110 T105 110 T155 110 T205 110 M40 105 L40 80 L55 70 L70 80 L70 105 M46 105 L46 87 L63 87 L63 105' },
    { zip: '44121', accent: '#b36043', light: '#f3c8a9', landmark: 'CASTELLO ESTENSE', art: 'M10 110 L10 40 L50 40 L50 110 M150 110 L150 40 L190 40 L190 110 M50 110 L50 55 L150 55 L150 110 M5 40 L20 25 L40 25 L55 40 M145 40 L160 25 L180 25 L195 40 M85 110 L85 78 Q100 58 115 78 L115 110 M20 55 L20 70 M35 55 L35 70 M165 55 L165 70 M180 55 L180 70' },
    { zip: '00100', accent: '#b9543e', light: '#eec29f', landmark: 'KOLOSEUM', art: 'M10 110 L10 55 Q100 15 190 55 L190 110 M10 75 Q100 43 190 75 M10 95 Q100 67 190 95 M30 68 L30 55 M55 61 L55 48 M80 56 L80 43 M105 55 L105 42 M130 57 L130 44 M155 62 L155 49 M175 68 L175 55 M30 92 L30 78 M55 86 L55 71 M80 82 L80 67 M105 81 L105 66 M130 83 L130 68 M155 88 L155 73 M175 94 L175 79' },
    { zip: '811 01', accent: '#416e9b', light: '#c4d7e9', landmark: 'BRATISLAVSKÝ HRAD', art: 'M25 110 L25 50 L175 50 L175 110 M35 50 L35 25 L55 25 L55 50 M145 50 L145 25 L165 25 L165 50 M31 25 L45 8 L59 25 M141 25 L155 8 L169 25 M75 110 L75 75 L125 75 L125 110 M5 110 L195 110' },
    { zip: '110 00', accent: '#a84e53', light: '#eac4bb', landmark: 'KARLOV MOST', art: 'M5 105 Q35 80 65 105 Q100 78 135 105 Q165 80 195 105 M5 78 L195 78 M20 78 L20 35 L42 35 L42 78 M16 35 L31 10 L46 35 M155 78 L155 45 L178 45 L178 78 M151 45 L166 18 L182 45 M65 78 L65 62 M100 78 L100 57 M135 78 L135 62' },
    { zip: '974 01', accent: '#547a69', light: '#c9dcc7', landmark: 'HODINOVÁ VEŽA', art: 'M10 110 L10 75 L55 75 L55 110 M145 110 L145 75 L190 75 L190 110 M70 110 L70 40 L130 40 L130 110 M65 40 L100 12 L135 40 M100 12 L100 3 M100 52 A13 13 0 1 0 100 78 A13 13 0 1 0 100 52 M100 55 L100 65 L108 69 M90 110 L90 88 L110 88 L110 110' },
    { zip: '602 00', accent: '#9a6249', light: '#e9cbb4', landmark: 'PETROV · BRNO', art: 'M20 110 L20 65 L180 65 L180 110 M45 65 L45 32 L55 32 L55 65 M40 32 L50 6 L60 32 M140 65 L140 32 L150 32 L150 65 M135 32 L145 6 L155 32 M75 110 L75 80 Q100 55 125 80 L125 110 M10 110 L190 110' },
    { zip: '015 01', accent: '#688151', light: '#d3dfb9', landmark: 'RAJECKÁ DOLINA', art: 'M5 110 L48 50 L68 73 L100 20 L140 80 L160 54 L195 110 M30 110 L30 86 M20 94 L30 72 L40 94 M163 110 L163 85 M151 94 L163 68 L175 94 M76 110 L76 95 L100 78 L124 95 L124 110' },
    { zip: '702 00', accent: '#476b79', light: '#bdd8d9', landmark: 'DOLNÍ VÍTKOVICE', art: 'M10 110 L10 70 L55 70 L55 110 M25 70 L25 30 L40 30 L40 70 M80 110 L80 40 L125 40 L125 110 M75 40 L102 15 L130 40 M145 110 L145 60 L190 60 L190 110 M160 60 L160 20 L175 20 L175 60 M5 110 L195 110' },
    { zip: '040 01', accent: '#526c91', light: '#c8d3e2', landmark: 'DÓM SV. ALŽBETY', art: 'M20 110 L20 68 L180 68 L180 110 M45 68 L45 35 L60 35 L60 68 M40 35 L52 8 L65 35 M135 68 L135 35 L150 35 L150 68 M130 35 L142 8 L155 35 M80 110 L80 82 Q100 60 120 82 L120 110 M10 110 L190 110' },
    { zip: '60311', accent: '#6f608e', light: '#d8cee5', landmark: 'FRANKFURT SKYLINE', art: 'M5 110 L5 75 L30 75 L30 45 L50 45 L50 110 M60 110 L60 30 L78 30 L78 110 M69 30 L69 8 M88 110 L88 55 L110 55 L110 110 M120 110 L120 20 L145 20 L145 110 M155 110 L155 65 L180 65 L180 110 M190 110 L190 48 L200 48' },
    { zip: '105 58', accent: '#3d77a1', light: '#c2dfeb', landmark: 'AKROPOLA', art: 'M10 110 L190 110 M20 100 L180 100 M30 90 L170 90 M35 38 L100 10 L165 38 Z M42 45 L158 45 M48 45 L48 90 M66 45 L66 90 M84 45 L84 90 M102 45 L102 90 M120 45 L120 90 M138 45 L138 90 M155 45 L155 90' },
    { zip: '036 01', accent: '#786b9c', light: '#d9d2e8', landmark: 'MALÁ FATRA · MARTIN', art: 'M5 110 L40 58 L60 78 L100 18 L140 76 L160 50 L195 110 M75 55 L100 18 L125 55 L112 48 L100 55 L88 48 Z M40 110 L40 90 L70 90 L70 110 M35 90 L55 75 L75 90' }
  ];
  const finish = { zip: '', accent: '#405c89', light: '#c9d8e9', landmark: 'CIEĽOVÁ ROVINKA', art: 'M25 110 L25 20 L175 20 L175 110 M25 20 L175 20 M25 45 L175 45 M50 20 L50 45 M75 20 L75 45 M100 20 L100 45 M125 20 L125 45 M150 20 L150 45' };
  const addedPlace = { ...finish, landmark: 'BEŽECKÁ ZASTÁVKA' };
  let openId = null, opener = null, photo = null, photoSource = null, place = finish, photoVersion = 0, isAddedStop = false;
  let galleryVersion = 0, modalVersion = 0, downloadURL = null, shareFile = null, shareVersion = 0, shareTimer;
  let crop = { x: 50, y: 50, zoom: 1 }, moved = false;
  const pointers = new Map(), pointerStarts = new Map();

  function landmark(x, y, width, color) {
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

  function wrapMessage(text, width) {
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

  function draw(includeMessage = document.activeElement !== messageInput) {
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
    landmark(-100, 1100, 1150, 'rgba(255,255,255,.12)');

    ctx.save();
    ctx.translate(540, 840);
    ctx.rotate(-.035);
    ctx.shadowColor = 'rgba(10,15,24,.3)';
    ctx.shadowBlur = 28;
    ctx.shadowOffsetY = 12;
    ctx.fillStyle = '#fff';
    ctx.fillRect(-465, -385, 930, 770);
    ctx.shadowColor = 'transparent';
    if (photo) {
      const scale = Math.max(870 / photo.naturalWidth, 650 / photo.naturalHeight) * crop.zoom;
      const width = 870 / scale, height = 650 / scale;
      ctx.drawImage(photo, (photo.naturalWidth - width) * crop.x / 100,
        (photo.naturalHeight - height) * crop.y / 100,
        width, height, -435, -355, 870, 650);
    } else {
      ctx.fillStyle = place.light;
      ctx.fillRect(-435, -355, 870, 650);
      landmark(-170, -160, 340, place.accent);
      ctx.fillStyle = place.accent;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'top';
      ctx.font = '700 48px Caveat, cursive';
      ctx.fillText('Sem patrí tvoja fotka ♡', 0, 70);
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
      messageLines = wrapMessage(messageInput.value, 590);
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
    landmark(10, 43, 170, 'rgba(255,255,255,.9)');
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

  function canvasBlob() {
    return new Promise((resolve, reject) => canvas.toBlob(blob => {
      if (blob) resolve(blob); else reject(new Error('Pohľadnicu sa nepodarilo vytvoriť.'));
    }, 'image/png'));
  }

  async function check(response) {
    if (response.status === 401) throw new Error('Denník je zamknutý. Obnov stránku a zadaj heslo.');
    if (response.status === 413) throw new Error('Pohľadnica je príliš veľká. Skús inú fotku.');
    if (!response.ok) throw new Error('Niečo sa nepodarilo. Skontroluj pripojenie a skús znova.');
    return response;
  }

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
      const image = new Image(), url = URL.createObjectURL(source);
      image.onload = () => {
        URL.revokeObjectURL(url);
        if (version !== galleryVersion) return;
        photo = image; photoSource = source;
        cityInput.value = details.city; dateInput.value = details.date;
        paceInput.value = details.pace; messageInput.value = details.message;
        crop = { x: details.cropX, y: details.cropY, zoom: details.cropZoom };
        photoTarget.setAttribute('data-has-photo', ''); photoTargetLabel.textContent = 'Zmeniť fotku';
        savedCardsStatus.textContent = ''; editor.hidden = false; draw(); prepareShare();
      };
      image.onerror = () => {
        URL.revokeObjectURL(url);
        if (version === galleryVersion) savedCardsStatus.textContent = 'Uloženú fotku sa nepodarilo načítať. Skús to znova.';
      };
      image.src = url;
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
    shareFile = null;
    shareCard.disabled = true;
    clearDownload();
    if (!photo) return;
    if (typeof File === 'undefined' || !navigator.share || !navigator.canShare) {
      status.textContent = 'Zdieľanie tu nie je dostupné. Použi ikonu stiahnutia.';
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

  shareCard.addEventListener('click', async () => {
    const file = shareFile, opened = modalVersion, stop = openId, source = photoSource, details = postcardDetails();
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
    const saving = savePostcard(stop, source, file, details).then(() => null, error => error);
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
    openId = id; opener = element; photo = null; photoSource = null; photoVersion++; modalVersion++;
    form.reset();
    form.inert = false;
    resetCrop();
    const race = RACES[id];
    cityInput.value = race.city;
    dateInput.value = race.when;
    isAddedStop = (typeof race.id === 'string' && !/^\d+$/.test(race.id)) ||
      (typeof race.originalRace === 'string' && race.originalRace !== race.race);
    place = isAddedStop || (race.artCity && race.artCity !== race.city) ? addedPlace : places[race.art ?? id] || finish;
    photoTargetLabel.textContent = 'Pridať fotku';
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
    const base = Math.max(870 / photo.naturalWidth, 650 / photo.naturalHeight);
    const oldWidth = 870 / (base * crop.zoom), oldHeight = 650 / (base * crop.zoom);
    const left = (photo.naturalWidth - oldWidth) * crop.x / 100;
    const top = (photo.naturalHeight - oldHeight) * crop.y / 100;
    crop.zoom = Math.max(1, Math.min(3, crop.zoom * factor));
    const width = 870 / (base * crop.zoom), height = 650 / (base * crop.zoom);
    const position = (start, oldSize, newSize, oldPoint, newPoint, frameSize, imageSize) => {
      const available = imageSize - newSize;
      if (available < 1e-8) return 50;
      return Math.max(0, Math.min(100, (start + oldPoint * oldSize / frameSize - newPoint * newSize / frameSize) / available * 100));
    };
    crop.x = position(left, oldWidth, width, from.x, to.x, 870, photo.naturalWidth);
    crop.y = position(top, oldHeight, height, from.y, to.y, 650, photo.naturalHeight);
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
    openId = null; photo = null; photoSource = null; photoVersion++; galleryVersion++; modalVersion++;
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
    photo = null; photoSource = null; resetCrop(); photoTargetLabel.textContent = 'Pridať fotku'; draw(); prepareShare();
    if (!file) return;
    const image = new Image(), url = URL.createObjectURL(file);
    status.textContent = 'Načítavam fotku…';
    image.onload = () => {
      URL.revokeObjectURL(url);
      if (version !== photoVersion) return;
      photo = image; photoSource = file; photoTarget.setAttribute('data-has-photo', ''); photoTargetLabel.textContent = 'Zmeniť fotku'; status.textContent = ''; draw(); prepareShare();
    };
    image.onerror = () => {
      URL.revokeObjectURL(url);
      if (version !== photoVersion) return;
      photoInput.value = '';
      status.textContent = 'Fotku sa nepodarilo načítať. Skús inú.';
    };
    image.src = url;
  });
  form.addEventListener('submit', async event => {
    event.preventDefault();
    if (!photo) { status.textContent = 'Najprv vyber fotku a počkaj, kým sa načíta.'; return; }
    const stop = openId, version = photoVersion, opened = modalVersion, button = $('#saveCardBtn');
    button.disabled = true; form.inert = true; status.textContent = 'Ukladám pohľadnicu…';
    try {
      await document.fonts.ready;
      if (openId !== stop || photoVersion !== version) return;
      draw(true);
      const details = postcardDetails();
      const source = photoSource;
      const blob = await canvasBlob();
      await savePostcard(stop, source, blob, details);
      if (modalVersion === opened) {
        clearDownload();
        downloadURL = URL.createObjectURL(blob);
        downloadCard.href = downloadURL;
        downloadCard.download = 'pohladnica.png';
        downloadCard.hidden = false;
        downloadCard.click();
        status.textContent = 'Pohľadnica je uložená v denníku ♡ Ak sa nestiahla, použi odkaz nižšie.';
      } else {
        const url = URL.createObjectURL(blob), link = document.createElement('a');
        link.href = url; link.download = 'pohladnica.png'; link.click();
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
