window.setupPostcards = function ({ RACES, N }) {
  const $ = selector => document.querySelector(selector);
  const canvas = $('#storyCanvas'), ctx = canvas.getContext('2d');
  const modal = $('#modal'), form = $('#postcardForm'), photoInput = $('#cardPhoto');
  const status = $('#cardStatus'), savedStatus = $('#savedStatus'), savedCards = $('#savedCards');
  let openId = null, opener = null, photo = null, photoVersion = 0, listVersion = 0, objectUrls = [];

  function clearImages() {
    objectUrls.forEach(url => URL.revokeObjectURL(url));
    objectUrls = [];
    savedCards.replaceChildren();
  }

  function drawText(text, x, y, width, lineHeight) {
    const words = text.trim().split(/\s+/);
    if (!text.trim()) return;
    let line = '', lines = [];
    words.forEach(word => {
      const next = line ? line + ' ' + word : word;
      if (line && ctx.measureText(next).width > width) { lines.push(line); line = word; }
      else line = next;
    });
    if (line) lines.push(line);
    lines.slice(0, 5).forEach((value, index) => ctx.fillText(value, x, y + index * lineHeight, width));
  }

  function draw() {
    const rose = $('#cardTemplate').value === 'rose';
    const ink = rose ? '#844d60' : '#65513e';
    ctx.fillStyle = rose ? '#efd5d6' : '#ead9b9';
    ctx.fillRect(0, 0, 1080, 1920);
    ctx.fillStyle = rose ? '#fff2ef' : '#fff8e9';
    ctx.fillRect(65, 185, 950, 1540);
    ctx.strokeStyle = rose ? '#c8939c' : '#c5ad84';
    ctx.lineWidth = 4;
    ctx.strokeRect(82, 202, 916, 1506);

    ctx.fillStyle = ink;
    ctx.textBaseline = 'top';
    ctx.font = '700 32px Georgia, serif';
    ctx.fillText('POHĽADNICA Z CIEĽA', 125, 265);
    ctx.font = 'italic 28px Georgia, serif';
    ctx.fillText("Šimi's Running Diary", 125, 312);

    ctx.fillStyle = rose ? '#e5c4c7' : '#e5d5b9';
    ctx.fillRect(125, 375, 830, 710);
    if (photo) {
      const scale = Math.max(830 / photo.naturalWidth, 710 / photo.naturalHeight);
      const width = photo.naturalWidth * scale, height = photo.naturalHeight * scale;
      ctx.save();
      ctx.beginPath(); ctx.rect(125, 375, 830, 710); ctx.clip();
      ctx.drawImage(photo, 125 + (830 - width) / 2, 375 + (710 - height) / 2, width, height);
      ctx.restore();
    } else {
      ctx.textAlign = 'center'; ctx.fillStyle = ink; ctx.font = 'italic 38px Georgia, serif';
      ctx.fillText('Sem príde tvoja fotka ♡', 540, 700); ctx.textAlign = 'left';
    }

    const race = openId === N ? { city: 'Cieľová rovinka', when: '2027' } : RACES[openId];
    ctx.fillStyle = ink;
    ctx.font = 'bold 62px Georgia, serif';
    ctx.fillText(race.city, 125, 1130, 550);
    ctx.font = 'italic 30px Georgia, serif';
    ctx.fillText(race.when, 128, 1205, 550);
    ctx.font = 'italic 38px Georgia, serif';
    drawText($('#cardCaption').value, 128, 1290, 575, 52);

    ctx.save();
    ctx.translate(825, 1250); ctx.rotate(.1);
    ctx.fillStyle = rose ? '#e5b4be' : '#d9bb8c';
    ctx.fillRect(-90, -110, 180, 215);
    ctx.strokeStyle = '#fff8e9'; ctx.lineWidth = 7; ctx.setLineDash([5, 8]);
    ctx.strokeRect(-80, -100, 160, 195); ctx.setLineDash([]);
    ctx.fillStyle = ink; ctx.textAlign = 'center';
    ctx.font = '65px Georgia, serif'; ctx.fillText('♡', 0, -68);
    ctx.font = 'bold 21px Georgia, serif'; ctx.fillText('42,195 KM', 0, 40);
    ctx.restore();
    ctx.save();
    ctx.translate(800, 1420); ctx.rotate(-.16);
    ctx.strokeStyle = ink; ctx.lineWidth = 4;
    ctx.beginPath(); ctx.arc(0, 0, 73, 0, Math.PI * 2); ctx.stroke();
    ctx.beginPath(); ctx.arc(0, 0, 62, 0, Math.PI * 2); ctx.stroke();
    ctx.fillStyle = ink; ctx.textAlign = 'center';
    ctx.font = 'bold 21px Georgia, serif'; ctx.fillText('MARATÓN', 0, -24);
    ctx.font = '24px Georgia, serif'; ctx.fillText('2027', 0, 10);
    ctx.restore();
    ctx.fillStyle = ink; ctx.font = 'italic 25px Georgia, serif';
    ctx.fillText('S láskou, z každého kilometra ♡', 128, 1620);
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

  function cardUrl(stop, id) { return `/api/postcards/${stop}/${id}`; }

  async function loadCards(stop) {
    const version = ++listVersion;
    clearImages();
    savedStatus.textContent = 'Načítavam pohľadnice…';
    try {
      const cards = await (await check(await fetch(`/api/postcards?stop=${stop}`))).json();
      if (version !== listVersion || openId !== stop) return;
      if (!cards.length) { savedStatus.textContent = 'Zatiaľ tu nie je žiadna pohľadnica.'; return; }
      savedStatus.textContent = '';
      for (const card of cards) {
        const article = document.createElement('article');
        article.className = 'saved-card';
        const image = document.createElement('img');
        image.alt = 'Uložená pohľadnica';
        image.loading = 'lazy';
        const share = document.createElement('button');
        share.className = 'btn'; share.type = 'button'; share.textContent = 'Zdieľať';
        share.disabled = true;
        const download = document.createElement('a');
        download.className = 'btn'; download.textContent = 'Stiahnuť';
        download.download = 'simi-pohladnica.png'; download.hidden = true;
        const remove = document.createElement('button');
        remove.className = 'btn'; remove.type = 'button'; remove.textContent = 'Vymazať';
        remove.addEventListener('click', async () => {
          if (!confirm('Naozaj vymazať túto pohľadnicu?')) return;
          remove.disabled = true;
          try {
            await check(await fetch(cardUrl(stop, card.id), { method: 'DELETE' }));
            if (openId === stop) await loadCards(stop);
          } catch (error) { savedStatus.textContent = error.message; remove.disabled = false; }
        });
        article.append(image, share, download, remove);
        savedCards.append(article);
        fetch(cardUrl(stop, card.id)).then(check).then(result => result.blob()).then(blob => {
          if (version !== listVersion || openId !== stop) return;
          const file = new File([blob], 'simi-pohladnica.png', { type: 'image/png' });
          const url = URL.createObjectURL(blob);
          objectUrls.push(url);
          image.src = url; download.href = url; download.hidden = false;
          share.disabled = false;
          share.addEventListener('click', () => {
            if (!navigator.share || !navigator.canShare || !navigator.canShare({ files: [file] })) {
              savedStatus.textContent = 'Zdieľanie nie je podporované. Stiahni obrázok a pridaj ho do príbehu.';
              return;
            }
            navigator.share({ files: [file] }).catch(error => {
              if (error.name !== 'AbortError') savedStatus.textContent = 'Zdieľanie sa nepodarilo. Skús obrázok stiahnuť.';
            });
          });
        }).catch(error => {
          if (version === listVersion && openId === stop) savedStatus.textContent = error.message;
        });
      }
    } catch (error) {
      if (version === listVersion && openId === stop) savedStatus.textContent = error.message;
    }
  }

  function openStop(id, element) {
    openId = id; opener = element; photo = null; photoVersion++;
    form.reset();
    $('#mKicker').textContent = id === N ? 'Cieľ' : `Zastávka ${id + 1} z ${N}`;
    $('#mTitle').textContent = id === N ? 'Cieľová rovinka' : RACES[id].city;
    $('#mSub').textContent = id === N ? '2027' : `${RACES[id].race} · ${RACES[id].when}`;
    status.textContent = '';
    draw(); modal.hidden = false; document.body.style.overflow = 'hidden';
    modal.querySelector('.x').focus();
    loadCards(id);
  }

  function close() {
    modal.hidden = true; document.body.style.overflow = '';
    openId = null; photo = null; photoVersion++; listVersion++; clearImages();
    if (opener) opener.focus();
  }

  $('#gStops').addEventListener('click', event => {
    const stop = event.target.closest('.stop');
    if (stop) openStop(Number(stop.dataset.i), stop);
  });
  $('#gStops').addEventListener('keydown', event => {
    const stop = event.target.closest('.stop');
    if (stop && (event.key === 'Enter' || event.key === ' ')) {
      event.preventDefault(); openStop(Number(stop.dataset.i), stop);
    }
  });
  modal.addEventListener('click', event => { if (event.target.closest('[data-close]')) close(); });
  addEventListener('keydown', event => { if (event.key === 'Escape' && !modal.hidden) close(); });
  $('#cardTemplate').addEventListener('change', draw);
  $('#cardCaption').addEventListener('input', draw);
  photoInput.addEventListener('change', () => {
    const version = ++photoVersion, file = photoInput.files[0];
    photo = null; draw();
    if (!file) return;
    const image = new Image(), url = URL.createObjectURL(file);
    status.textContent = 'Načítavam fotku…';
    image.onload = () => {
      URL.revokeObjectURL(url);
      if (version !== photoVersion) return;
      photo = image; status.textContent = ''; draw();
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
    const stop = openId, button = $('#saveCardBtn');
    button.disabled = true; status.textContent = 'Ukladám pohľadnicu…';
    try {
      const blob = await canvasBlob();
      await check(await fetch(`/api/postcards?stop=${stop}`, {
        method: 'POST', headers: { 'Content-Type': 'image/png' }, body: blob
      }));
      if (openId === stop) {
        status.textContent = 'Pohľadnica je uložená ♡';
        await loadCards(stop);
      }
    } catch (error) { if (openId === stop) status.textContent = error.message; }
    finally { button.disabled = false; }
  });
  $('#logoutBtn').addEventListener('click', async () => {
    try { await check(await fetch('/api/logout', { method: 'POST' })); location.replace('/'); }
    catch (error) { alert(error.message); }
  });
};
