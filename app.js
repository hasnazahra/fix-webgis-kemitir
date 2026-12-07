/* AquaGIS — rebuilt cleanly from the original SHP collection. */
(() => {
  'use strict';

  const DATA = {
    admin: '/data/administrasi_rt.geojson',
    sources: '/data/titik_sumber_air.geojson',
    buffers: {
      100: '/data/buffer_100m.geojson',
      200: '/data/buffer_200m.geojson',
      400: '/data/buffer_400m.geojson',
      600: '/data/buffer_600m.geojson',
      1000: '/data/buffer_1km.geojson'
    }
  };

  const $ = (id) => document.getElementById(id);
  const number = (v) => {
    const n = Number(v);
    return Number.isFinite(n) ? n : 0;
  };
  const safe = (v) => String(v ?? '—').replace(/[&<>"']/g, c => ({
    '&':'&amp;', '<':'&lt;', '>':'&gt;', '"':'&quot;', "'":'&#39;'
  })[c]);
  const formatNumber = (v, digits = 0) => number(v).toLocaleString('id-ID', {
    minimumFractionDigits: digits, maximumFractionDigits: digits
  });
  const normalize = (v) => String(v ?? '').toLowerCase().replace(/\s+/g, ' ').trim();

  const SOURCE_TYPES = {
    tandon: { label: 'Tandon', color: '#2474a8', icon: '<path d="M5 7h14v12H5zM8 4h8v3H8zM8 19v2m8-2v2"/>' },
    sumur: { label: 'Sumur', color: '#2d8b57', icon: '<path d="M4 9h16M6 9l2-4h8l2 4M7 9v10m10-10v10M5 19h14M10 13h4"/>' },
    mata: { label: 'Mata Air', color: '#00a6a6', icon: '<path d="M12 3C9 7 6 10 6 14a6 6 0 0 0 12 0c0-4-3-7-6-11z"/>' },
    sungai: { label: 'Sungai', color: '#6c63b5', icon: '<path d="M3 9c2-2 4-2 6 0s4 2 6 0 4-2 6-1M3 15c2-2 4-2 6 0s4 2 6 0 4-2 6-1"/>' },
    pamsimas: { label: 'PAMSIMAS', color: '#d97706', icon: '<path d="M5 8h10a3 3 0 0 1 3 3v1h-3v-1a1 1 0 0 0-1-1H5zM8 8V5h5v3M18 12v3m-2-1h4M11 13c-1.5 2-2 2.7-2 4a2 2 0 0 0 4 0c0-1.3-.5-2-2-4z"/>' },
    other: { label: 'Lainnya', color: '#64748b', icon: '<circle cx="12" cy="12" r="6"/>' }
  };

  const BUFFER_STYLES = {
    100: { color: '#1769aa', fillColor: '#1769aa' },
    200: { color: '#00a6d6', fillColor: '#00a6d6' },
    400: { color: '#8e63ce', fillColor: '#8e63ce' },
    600: { color: '#f28e2b', fillColor: '#f28e2b' },
    1000: { color: '#596b7a', fillColor: '#596b7a' }
  };

  const CLASS_STYLES = {
    'kelas 1': { color: '#3b9a70', fillColor: '#65bd91', label: 'Rendah · Kelas 1' },
    'kelas 2': { color: '#c99d35', fillColor: '#f0ca69', label: 'Sedang · Kelas 2' },
    'kelas 3': { color: '#c86c65', fillColor: '#e98980', label: 'Tinggi · Kelas 3' }
  };

  let map;
  let adminData;
  let sourceData;
  let adminLayer;
  let adminHitLayer;
  let sourceLayer;
  const bufferLayers = {};
  const bufferData = {};
  const adminLeafletLayers = [];
  let activeBase;
  let selectedAdminLayer = null;
  let selectedSourceLayer = null;
  let selectedBufferLayer = null;

  function sourceType(properties) {
    const value = normalize(properties && properties.Jenis);
    if (value.includes('tandon')) return SOURCE_TYPES.tandon;
    if (value.includes('sumur')) return SOURCE_TYPES.sumur;
    if (value.includes('mata air')) return SOURCE_TYPES.mata;
    if (value.includes('sungai')) return SOURCE_TYPES.sungai;
    if (value.includes('pamsima')) return SOURCE_TYPES.pamsimas;
    return SOURCE_TYPES.other;
  }

  function markerIcon(properties, selected = false) {
    const type = sourceType(properties);
    const size = selected ? 38 : 32;
    return L.divIcon({
      className: 'source-div-icon',
      iconSize: [size, size],
      iconAnchor: [size / 2, size / 2],
      popupAnchor: [0, -size / 2],
      html: `<span class="source-marker" style="--marker-color:${type.color};width:${size}px;height:${size}px"><svg viewBox="0 0 24 24" fill="none" stroke="white" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">${type.icon}</svg></span>`
    });
  }

  function humanLabel(key) {
    const labels = {
      nmprov: 'Provinsi', nmkab: 'Kabupaten', nmkec: 'Kecamatan', nmdesa: 'Desa',
      nmsls: 'Wilayah RT', nmdusun: 'Dusun', sumber: 'Sumber data',
      Shape_Leng: 'Panjang geometri (m)', Shape_Area: 'Luas geometri (m²)',
      Jml_warga: 'Jumlah warga (jiwa)', air_l_day: 'Kebutuhan per orang (liter/hari)',
      air_RT_l_d: 'Kebutuhan air RT (liter/hari)', kelas_keb: 'Kelas kebutuhan',
      Jenis: 'Jenis sumber air', X: 'Koordinat X (UTM)', Y: 'Koordinat Y (UTM)',
      Lokasi: 'Nama / lokasi', ID: 'ID sumber air', 'RT/RW': 'Wilayah RT/RW',
      Kondisi: 'Kondisi', Sumber: 'Asal sumber air', t_tempuh: 'Estimasi waktu tempuh'
    };
    return labels[key] || key.replace(/_/g, ' ');
  }

  function displayValue(key, value) {
    if (value === null || value === undefined || value === '') return '—';
    if (typeof value === 'number') {
      const digits = Number.isInteger(value) ? 0 : 2;
      return formatNumber(value, digits);
    }
    return String(value).replace(/\s+/g, ' ').trim() || '—';
  }

  function detailRows(properties) {
    return Object.entries(properties || {}).map(([key, value]) =>
      `<div class="detail-stat"><span>${safe(humanLabel(key))}</span><strong>${safe(displayValue(key, value))}</strong></div>`
    ).join('');
  }

  function popupHTML(title, type, properties) {
    const rows = Object.entries(properties || {}).map(([key, value]) =>
      `<div class="popup-row"><span>${safe(humanLabel(key))}</span><b>${safe(displayValue(key, value))}</b></div>`
    ).join('');
    return `<div class="popup-caption">${safe(type)}</div><div class="popup-title">${safe(title)}</div>${rows}`;
  }

  function showDetail(title, type, properties, latlng, popup = true) {
    $('detailContent').className = 'detail-content';
    $('detailContent').innerHTML = `
      <span class="detail-tag">${safe(type)}</span>
      <h3 class="detail-title">${safe(title)}</h3>
      <p class="detail-sub">${Object.keys(properties || {}).length} atribut dari data SHP</p>
      ${detailRows(properties)}
    `;
    if (popup && latlng) {
      L.popup({ maxWidth: 360, minWidth: 245, maxHeight: 310, autoPan: true })
        .setLatLng(latlng)
        .setContent(popupHTML(title, type, properties))
        .openOn(map);
    }
  }

  function setLoadStatus(state, title, subtitle) {
    const el = $('loadStatus');
    el.className = `hero-status ${state || ''}`;
    el.innerHTML = `<span class="status-dot"></span><div><b>${safe(title)}</b><small>${safe(subtitle)}</small></div>`;
  }

  function setError(message) {
    const el = $('errorBanner');
    el.hidden = false;
    el.textContent = message;
  }

  async function fetchGeoJSON(path, required = true) {
    const url = new URL(path, window.location.origin).href;
    let response;
    try {
      response = await fetch(url, { cache: 'no-store' });
    } catch (error) {
      throw new Error(`Tidak dapat menghubungi ${url}. Detail browser: ${error.message}`);
    }
    if (!response.ok) {
      throw new Error(`HTTP ${response.status} ${response.statusText} saat membaca ${url}`);
    }
    let data;
    try {
      data = await response.json();
    } catch (error) {
      throw new Error(`Respons dari ${url} bukan JSON yang valid. Periksa apakah file GeoJSON benar-benar ada di folder /data.`);
    }
    if (!data || data.type !== 'FeatureCollection' || !Array.isArray(data.features)) {
      throw new Error(`Struktur GeoJSON tidak valid pada ${url}`);
    }
    return data;
  }

  function adminStyle(feature) {
    const p = feature.properties || {};
    const cls = normalize(p.kelas_keb);
    const style = CLASS_STYLES[cls] || { color: '#71848a', fillColor: '#aebcc0' };
    const noPopulation = number(p.Jml_warga) <= 0;
    return {
      pane: 'adminPane',
      color: noPopulation ? '#e6f0ee' : style.color,
      weight: 1.7,
      opacity: 0.95,
      fillColor: style.fillColor,
      fillOpacity: noPopulation ? 0 : 0.34
    };
  }

  function createMap() {
    if (!window.L) throw new Error('Leaflet tidak berhasil dimuat dari CDN. Periksa akses ke unpkg.com.');
    map = L.map('map', { zoomControl: true, preferCanvas: true }).setView([-7.235, 110.325], 15);

    map.createPane('adminPane');
    map.getPane('adminPane').style.zIndex = 410;
    map.createPane('bufferPane');
    map.getPane('bufferPane').style.zIndex = 420;
    // Transparent hit-test pane: receives RT clicks above buffers without changing map appearance.
    map.createPane('adminHitPane');
    map.getPane('adminHitPane').style.zIndex = 640;
    map.createPane('sourcePane');
    map.getPane('sourcePane').style.zIndex = 650;

    const satellite = L.tileLayer(
      'https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}',
      { attribution: 'Tiles © Esri — Source: Esri, Maxar, Earthstar Geographics', maxZoom: 19 }
    );
    const streets = L.tileLayer(
      'https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png',
      { attribution: '© OpenStreetMap contributors', maxZoom: 19 }
    );
    satellite.addTo(map);
    activeBase = satellite;
    L.control.layers({ 'Satelit': satellite, 'Peta jalan': streets }, null, { position: 'topright', collapsed: true }).addTo(map);
    map.on('click', identifyPolygon);
    return map;
  }

  function createAdminLayer(data) {
    adminData = data;
    adminLeafletLayers.length = 0;
    adminLayer = L.geoJSON(data, {
      pane: 'adminPane',
      interactive: false,
      style: adminStyle,
      onEachFeature: (feature, layer) => adminLeafletLayers.push({ feature, layer })
    }).addTo(map);

    // Keep the original colored RT polygons untouched. This invisible layer only
    // captures clicks that would otherwise be intercepted by the buffer canvas.
    adminHitLayer = L.geoJSON(data, {
      pane: 'adminHitPane',
      interactive: true,
      bubblingMouseEvents: false,
      style: () => ({
        stroke: false,
        fill: true,
        fillColor: '#000000',
        fillOpacity: 0.001,
        opacity: 0,
        weight: 0
      }),
      onEachFeature: (feature, layer) => {
        layer.on('click', event => {
          const mode = document.querySelector('input[name="clickMode"]:checked')?.value || 'admin';
          if (mode === 'admin') {
            showAdminFeature(feature, event.latlng);
          } else {
            // Preserve the existing buffer-identification mode.
            identifyPolygon(event);
          }
        });
      }
    }).addTo(map);
  }

  function createSourceLayer(data) {
    sourceData = data;
    sourceLayer = L.geoJSON(data, {
      pane: 'sourcePane',
      pointToLayer: (feature, latlng) => L.marker(latlng, {
        pane: 'sourcePane',
        icon: markerIcon(feature.properties || {}),
        keyboard: true,
        bubblingMouseEvents: false
      }),
      onEachFeature: (feature, layer) => {
        const p = feature.properties || {};
        const type = sourceType(p);
        const title = p.Lokasi || p.ID || type.label;
        layer.bindTooltip(`${p.ID || ''} · ${type.label}`, { direction: 'top', offset: [0, -12] });
        layer.on('click', () => {
          if (selectedSourceLayer && selectedSourceLayer !== layer) {
            selectedSourceLayer.setIcon(markerIcon(selectedSourceLayer.feature.properties || {}));
          }
          selectedSourceLayer = layer;
          layer.setIcon(markerIcon(p, true));
          showDetail(title, 'TITIK SUMBER AIR', p, layer.getLatLng());
        });
      }
    }).addTo(map);
  }

  function createBufferLayer(radius, data) {
    bufferData[radius] = data;
    const style = BUFFER_STYLES[radius];
    bufferLayers[radius] = L.geoJSON(data, {
      pane: 'bufferPane',
      interactive: false,
      style: () => ({
        color: style.color,
        weight: 1.2,
        opacity: 0.85,
        fillColor: style.fillColor,
        fillOpacity: 0.19
      })
    });
  }

  function pointInRing(point, ring) {
    const x = point[0], y = point[1];
    let inside = false;
    for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
      const xi = ring[i][0], yi = ring[i][1];
      const xj = ring[j][0], yj = ring[j][1];
      const crosses = ((yi > y) !== (yj > y)) &&
        (x < (xj - xi) * (y - yi) / ((yj - yi) || Number.EPSILON) + xi);
      if (crosses) inside = !inside;
    }
    return inside;
  }

  function pointInPolygonCoordinates(point, coordinates) {
    if (!coordinates || !coordinates.length || !pointInRing(point, coordinates[0])) return false;
    for (let i = 1; i < coordinates.length; i++) {
      if (pointInRing(point, coordinates[i])) return false;
    }
    return true;
  }

  function geometryContains(geometry, latlng) {
    if (!geometry) return false;
    const point = [latlng.lng, latlng.lat];
    if (geometry.type === 'Polygon') return pointInPolygonCoordinates(point, geometry.coordinates);
    if (geometry.type === 'MultiPolygon') return geometry.coordinates.some(poly => pointInPolygonCoordinates(point, poly));
    return false;
  }

  function findFeatureAt(collection, latlng) {
    if (!collection || !collection.features) return null;
    // reverse order makes later features win if boundaries overlap.
    for (let i = collection.features.length - 1; i >= 0; i--) {
      const feature = collection.features[i];
      if (geometryContains(feature.geometry, latlng)) return feature;
    }
    return null;
  }

  function identifyPolygon(event) {
    const mode = document.querySelector('input[name="clickMode"]:checked')?.value || 'admin';
    if (mode === 'admin') {
      if (!$('toggleAdmin').checked) {
        $('searchMessage').textContent = 'Aktifkan layer Administrasi RT terlebih dahulu.';
        return;
      }
      const feature = findFeatureAt(adminData, event.latlng);
      if (!feature) {
        $('searchMessage').textContent = 'Tidak ditemukan poligon administrasi pada lokasi yang diklik. Coba klik bagian tengah area.';
        return;
      }
      showAdminFeature(feature, event.latlng);
      return;
    }

    const radius = $('bufferRadius').value;
    const checkbox = document.querySelector(`[data-buffer="${radius}"]`);
    if (!checkbox || !checkbox.checked) {
      $('searchMessage').textContent = `Aktifkan layer Buffer ${radius} meter terlebih dahulu.`;
      return;
    }
    const feature = findFeatureAt(bufferData[radius], event.latlng);
    if (!feature) {
      $('searchMessage').textContent = `Tidak ditemukan poligon Buffer ${radius} meter pada lokasi yang diklik.`;
      return;
    }
    const p = feature.properties || {};
    const title = `${p.ID || 'Sumber air'} · Buffer ${radius} m`;
    showDetail(title, `ZONA BUFFER ${radius} METER`, p, event.latlng);
  }

  function showAdminFeature(feature, latlng, zoom = false) {
    const p = feature.properties || {};
    const title = p.nmsls || 'Area tanpa nama';
    if (selectedAdminLayer) selectedAdminLayer.setStyle(adminStyle(selectedAdminLayer.feature));
    const entry = adminLeafletLayers.find(item => item.feature === feature);
    if (entry) {
      selectedAdminLayer = entry.layer;
      selectedAdminLayer.setStyle({
        color: '#123e55', weight: 3, opacity: 1,
        fillColor: adminStyle(feature).fillColor,
        fillOpacity: number(p.Jml_warga) > 0 ? 0.48 : 0
      });
      if (zoom) map.fitBounds(entry.layer.getBounds(), { padding: [45, 45], maxZoom: 17 });
    }
    const center = latlng || (entry ? entry.layer.getBounds().getCenter() : map.getCenter());
    showDetail(title, number(p.Jml_warga) > 0 ? 'ADMINISTRASI RT' : 'AREA TANPA PENDUDUK', p, center);
    $('searchMessage').textContent = `Wilayah dipilih: ${title}`;
  }

  function renderStats() {
    const populated = adminData.features.filter(f => number(f.properties?.Jml_warga) > 0);
    const residents = populated.reduce((sum, f) => sum + number(f.properties.Jml_warga), 0);
    const water = populated.reduce((sum, f) => sum + number(f.properties.air_RT_l_d), 0);
    $('statPopulation').textContent = formatNumber(residents);
    $('statWater').textContent = formatNumber(water);
    $('statRT').textContent = formatNumber(populated.length);
    $('statSources').textContent = formatNumber(sourceData.features.length);
  }


  async function fetchJSON(path) {
    const url = new URL(path, window.location.origin).href;
    let response;
    try {
      response = await fetch(url, { cache: 'no-store' });
    } catch (error) {
      throw new Error(`Tidak dapat menghubungi ${url}. Detail browser: ${error.message}`);
    }
    if (!response.ok) throw new Error(`HTTP ${response.status} saat membaca ${url}`);
    try {
      return await response.json();
    } catch {
      throw new Error(`File analisis ${url} bukan JSON yang valid.`);
    }
  }

  function renderAnalysis(metrics) {
    const populated = adminData.features.filter(f => number(f.properties?.Jml_warga) > 0);
    const totalResidents = populated.reduce((sum, f) => sum + number(f.properties.Jml_warga), 0);
    const totalDemand = populated.reduce((sum, f) => sum + number(f.properties.air_RT_l_d), 0);
    const highClassCount = populated.filter(f => normalize(f.properties.kelas_keb) === 'kelas 3').length;

    $('analysisKpis').innerHTML = `
      <article class="analysis-kpi"><small>JUMLAH PENDUDUK</small><strong>${formatNumber(totalResidents)}</strong><span>${populated.length} RT berpenduduk</span></article>
      <article class="analysis-kpi"><small>KEBUTUHAN AIR HARIAN</small><strong>${formatNumber(totalDemand, 2)}</strong><span>Liter per hari</span></article>
      <article class="analysis-kpi"><small>RT KELAS KEBUTUHAN TINGGI</small><strong>${formatNumber(highClassCount)} RT</strong><span>Kelas 3</span></article>
      <article class="analysis-kpi"><small>TITIK SUMBER AIR</small><strong>${formatNumber(sourceData.features.length)}</strong><span>Seluruh jenis sumber air</span></article>
    `;

    const classColors = { 'Kelas 1': '#65bd91', 'Kelas 2': '#e4bd55', 'Kelas 3': '#e98980' };
    const classStats = ['Kelas 1', 'Kelas 2', 'Kelas 3'].map(kelas => {
      const subset = populated.filter(f => normalize(f.properties.kelas_keb) === normalize(kelas));
      return {
        kelas,
        jumlah_rt: subset.length,
        jumlah_penduduk: subset.reduce((sum, f) => sum + number(f.properties.Jml_warga), 0),
        kebutuhan_air_l_hari: subset.reduce((sum, f) => sum + number(f.properties.air_RT_l_d), 0)
      };
    });
    const maxClass = Math.max(1, ...classStats.map(x => x.jumlah_rt));
    $('classChart').innerHTML = classStats.map(item => `
      <div class="bar-row">
        <span class="bar-label">${safe(item.kelas)}</span>
        <div class="bar-track"><div class="bar-fill" style="width:${item.jumlah_rt / maxClass * 100}%;background:${classColors[item.kelas]}"></div></div>
        <span class="bar-value">${formatNumber(item.jumlah_rt)} RT</span>
        <span class="bar-meta">${formatNumber(item.jumlah_penduduk)} jiwa · ${formatNumber(item.kebutuhan_air_l_hari, 2)} L/hari</span>
      </div>
    `).join('');

    const sourceCounts = {};
    sourceData.features.forEach(feature => {
      const type = sourceType(feature.properties || {}).label;
      sourceCounts[type] = (sourceCounts[type] || 0) + 1;
    });
    const sourceColors = {
      'Tandon': '#2474a8', 'Sumur': '#2d8b57', 'Mata Air': '#00a6a6',
      'Sungai': '#6c63b5', 'PAMSIMAS': '#d97706', 'Lainnya': '#64748b'
    };
    const sourceEntries = Object.entries(sourceCounts).sort((a,b) => b[1]-a[1]);
    const maxSource = Math.max(1, ...sourceEntries.map(x => x[1]));
    $('sourceChart').innerHTML = sourceEntries.map(([label, count]) => `
      <div class="bar-row">
        <span class="bar-label">${safe(label)}</span>
        <div class="bar-track"><div class="bar-fill" style="width:${count / maxSource * 100}%;background:${sourceColors[label] || '#64748b'}"></div></div>
        <span class="bar-value">${formatNumber(count)} titik</span>
        <span class="bar-meta">${formatNumber(count / sourceData.features.length * 100, 1)}% dari seluruh inventaris</span>
      </div>
    `).join('');

    const top = populated.slice().sort((a,b) => number(b.properties.air_RT_l_d) - number(a.properties.air_RT_l_d)).slice(0,5);
    const maxDemand = Math.max(1, ...top.map(f => number(f.properties.air_RT_l_d)));
    $('topDemandChart').innerHTML = top.map(feature => {
      const p = feature.properties || {};
      const cls = normalize(p.kelas_keb);
      const color = classColors[p.kelas_keb] || '#168f91';
      return `
        <div class="bar-row">
          <span class="bar-label">${safe(p.nmsls)}</span>
          <div class="bar-track"><div class="bar-fill" style="width:${number(p.air_RT_l_d) / maxDemand * 100}%;background:${color}"></div></div>
          <span class="bar-value">${formatNumber(p.air_RT_l_d, 2)}</span>
          <span class="bar-meta">${formatNumber(p.Jml_warga)} jiwa · ${safe(p.kelas_keb || '—')} · liter/hari</span>
        </div>
      `;
    }).join('');

    const coverage = metrics && Array.isArray(metrics.cakupan_buffer) ? metrics.cakupan_buffer : [];
    if (!coverage.length) {
      $('coverageSummaryBody').innerHTML = '<tr><td colspan="4" class="table-loading">Data analisis cakupan belum tersedia.</td></tr>';
      $('coverageRTList').innerHTML = '<p class="chart-loading">Rincian cakupan tidak tersedia.</p>';
      return;
    }

    $('coverageSummaryBody').innerHTML = coverage.map(item => `
      <tr>
        <td><strong>${item.radius_m === 1000 ? '1 kilometer' : `${formatNumber(item.radius_m)} meter`}</strong></td>
        <td>${formatNumber(item.rt_tersentuh)} / ${formatNumber(populated.length)} RT</td>
        <td>${formatNumber(item.rt_cakupan_min_90_pct)} / ${formatNumber(populated.length)} RT</td>
        <td>${formatNumber(item.cakupan_luas_total_pct, 2)}%</td>
      </tr>
    `).join('');

    const coverageSelect = $('coverageRadius');
    const renderCoverageDetail = () => {
      const selected = coverage.find(item => String(item.radius_m) === String(coverageSelect.value)) || coverage[0];
      const details = (selected.per_rt || []).slice().sort((a,b) => a.coverage_pct - b.coverage_pct);
      $('coverageRTList').innerHTML = details.map(item => {
        const pct = Math.max(0, Math.min(100, number(item.coverage_pct)));
        const color = pct >= 90 ? '#299b83' : pct >= 50 ? '#d6a33c' : '#d77b70';
        return `
          <div class="coverage-rt-row">
            <span class="coverage-rt-name">${safe(item.wilayah_rt)}</span>
            <div class="coverage-rt-track"><div class="coverage-rt-fill" style="width:${pct}%;background:${color}"></div></div>
            <span class="coverage-rt-pct">${formatNumber(pct, 1)}%</span>
            <span class="coverage-rt-meta">${safe(item.dusun || '—')} · ${formatNumber(item.jumlah_warga)} jiwa · ${safe(item.kelas_kebutuhan || '—')}</span>
          </div>
        `;
      }).join('');
    };
    coverageSelect.addEventListener('change', renderCoverageDetail);
    renderCoverageDetail();
  }

  function renderTable() {
    const body = $('tableBody');
    const rows = adminData.features
      .filter(f => number(f.properties?.Jml_warga) > 0)
      .sort((a, b) => String(a.properties.nmsls).localeCompare(String(b.properties.nmsls), 'id'));
    const draw = (query = '') => {
      const q = normalize(query);
      const filtered = rows.filter(f => normalize([
        f.properties.nmsls, f.properties.nmdusun, f.properties.kelas_keb
      ].join(' ')).includes(q));
      if (!filtered.length) {
        body.innerHTML = '<tr><td colspan="6" class="table-loading">Tidak ada data yang cocok.</td></tr>';
        return;
      }
      body.innerHTML = filtered.map((f, index) => {
        const p = f.properties;
        return `<tr data-feature-index="${adminData.features.indexOf(f)}">
          <td><strong>${safe(p.nmsls)}</strong></td>
          <td>${safe(p.nmdusun || '—')}</td>
          <td>${formatNumber(p.Jml_warga)}</td>
          <td>${formatNumber(p.air_l_day, 2)}</td>
          <td>${formatNumber(p.air_RT_l_d, 2)}</td>
          <td>${safe(p.kelas_keb || '—')}</td>
        </tr>`;
      }).join('');
      body.querySelectorAll('tr[data-feature-index]').forEach(row => {
        row.addEventListener('click', () => {
          const feature = adminData.features[Number(row.dataset.featureIndex)];
          showAdminFeature(feature, null, true);
          document.querySelector('#peta').scrollIntoView({ behavior: 'smooth', block: 'start' });
        });
      });
    };
    draw('');
    $('tableSearch').addEventListener('input', e => draw(e.target.value));
    $('tableNote').textContent = `Menampilkan ${rows.length} RT berpenduduk. ${adminData.features.length - rows.length} area tanpa penduduk tetap dipertahankan pada peta dengan isian transparan.`;
  }

  function downloadCSV() {
    const rows = adminData.features.filter(f => number(f.properties?.Jml_warga) > 0);
    const header = ['Wilayah RT', 'Dusun', 'Jumlah warga', 'Liter/orang/hari', 'Kebutuhan air/hari', 'Kelas kebutuhan'];
    const values = rows.map(f => {
      const p = f.properties;
      return [p.nmsls, p.nmdusun, p.Jml_warga, p.air_l_day, p.air_RT_l_d, p.kelas_keb];
    });
    const csv = [header, ...values].map(row => row.map(v => `"${String(v ?? '').replace(/"/g, '""')}"`).join(',')).join('\n');
    const blob = new Blob(['\ufeff' + csv], { type: 'text/csv;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'aquaGIS-kebutuhan-air-per-RT.csv';
    a.click();
    URL.revokeObjectURL(url);
  }

  function wireControls() {
    $('toggleAdmin').addEventListener('change', e => {
      if (e.target.checked) {
        adminLayer.addTo(map);
        adminHitLayer.addTo(map);
      } else {
        map.removeLayer(adminLayer);
        map.removeLayer(adminHitLayer);
      }
    });
    $('toggleSources').addEventListener('change', e => {
      if (e.target.checked) sourceLayer.addTo(map);
      else map.removeLayer(sourceLayer);
    });
    document.querySelectorAll('[data-buffer]').forEach(input => {
      input.addEventListener('change', e => {
        const radius = e.target.dataset.buffer;
        if (!bufferLayers[radius]) return;
        if (e.target.checked) bufferLayers[radius].addTo(map);
        else map.removeLayer(bufferLayers[radius]);
      });
    });
    $('searchBtn').addEventListener('click', searchFeature);
    $('searchInput').addEventListener('keydown', e => { if (e.key === 'Enter') searchFeature(); });
    $('resetMap').addEventListener('click', () => {
      if (adminLayer && adminLayer.getBounds().isValid()) map.fitBounds(adminLayer.getBounds(), { padding: [30, 30] });
      $('searchMessage').textContent = '';
      map.closePopup();
    });
    $('downloadCsv').addEventListener('click', downloadCSV);
  }

  function searchFeature() {
    const q = normalize($('searchInput').value);
    if (!q) {
      $('searchMessage').textContent = 'Masukkan nama RT, dusun, ID, atau lokasi sumber air.';
      return;
    }
    const source = sourceData.features.find(f => {
      const p = f.properties || {};
      return [p.ID, p.Jenis, p.Lokasi, p['RT/RW']].some(v => normalize(v).includes(q));
    });
    if (source) {
      const p = source.properties || {};
      const entry = sourceLayer.getLayers().find(layer => layer.feature === source);
      if (entry) {
        map.setView(entry.getLatLng(), 18);
        entry.fire('click');
      }
      return;
    }
    const admin = adminData.features.find(f => {
      const p = f.properties || {};
      return [p.nmsls, p.nmdusun].some(v => normalize(v).includes(q));
    });
    if (admin) {
      $('toggleAdmin').checked = true;
      if (!map.hasLayer(adminLayer)) adminLayer.addTo(map);
      if (!map.hasLayer(adminHitLayer)) adminHitLayer.addTo(map);
      showAdminFeature(admin, null, true);
      return;
    }
    $('searchMessage').textContent = 'Objek tidak ditemukan. Periksa kembali kata kunci.';
  }

  async function start() {
    try {
      createMap();
      setLoadStatus('', 'Memuat data spasial…', 'Membaca data administrasi, sumber air, dan buffer');
      const [admin, sources] = await Promise.all([
        fetchGeoJSON(DATA.admin),
        fetchGeoJSON(DATA.sources)
      ]);
      let analysisMetrics = null;
      try {
        analysisMetrics = await fetchJSON('/data/analisis_spasial.json');
      } catch (analysisError) {
        console.warn('Data analisis tidak berhasil dimuat:', analysisError);
      }
      createAdminLayer(admin);
      createSourceLayer(sources);

      const bufferResults = await Promise.all(Object.entries(DATA.buffers).map(async ([radius, path]) => {
        try {
          const data = await fetchGeoJSON(path, false);
          createBufferLayer(radius, data);
          return { radius, ok: true, count: data.features.length };
        } catch (error) {
          console.warn(`Buffer ${radius} gagal dimuat`, error);
          return { radius, ok: false, error: error.message };
        }
      }));

      renderStats();
      renderAnalysis(analysisMetrics);
      renderTable();
      wireControls();
      const bounds = adminLayer.getBounds();
      if (bounds.isValid()) map.fitBounds(bounds, { padding: [25, 25] });
      const loaded = bufferResults.filter(r => r.ok).length;
      $('mapStatus').textContent = `${admin.features.length} poligon administrasi · ${sources.features.length} titik sumber air · ${loaded}/5 buffer`;
      setLoadStatus('ok', 'Data spasial berhasil dimuat', `18 poligon · 29 titik sumber air · ${loaded} layer buffer`);
      if (bufferResults.some(r => !r.ok)) {
        setError('Sebagian layer buffer tidak berhasil dimuat:\n' + bufferResults.filter(r => !r.ok).map(r => r.error).join('\n'));
      } else if (!analysisMetrics) {
        setError('Peta utama berhasil dimuat, tetapi data analisis belum tersedia. Pastikan file /data/analisis_spasial.json ikut diunggah ke repository.');
      }
    } catch (error) {
      console.error('AquaGIS data loading error:', error);
      setLoadStatus('fail', 'Data utama gagal dimuat', 'Periksa detail lokasi file di bawah');
      $('mapStatus').textContent = 'Data utama gagal dimuat';
      setError(`Gagal memuat data utama.\n${error.message}\n\nPastikan index.html, app.js, styles.css, dan folder data berada pada root repository. Folder data harus berisi administrasi_rt.geojson dan titik_sumber_air.geojson.`);
      $('tableBody').innerHTML = `<tr><td colspan="6" class="table-loading">Data atribut belum dapat dimuat.</td></tr>`;
      $('detailContent').className = 'empty-detail';
      $('detailContent').innerHTML = '<div class="empty-icon">!</div><b>Data belum tersedia</b><p>Periksa pesan kesalahan di atas peta.</p>';
    }
  }

  document.addEventListener('DOMContentLoaded', start);
})();