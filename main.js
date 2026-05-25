import L from 'leaflet';
import noUiSlider from 'nouislider';
import 'leaflet/dist/leaflet.css';
import 'nouislider/dist/nouislider.css';

let map;
let allProperties = [];
let markersLayer = new L.LayerGroup();

const devColors = {
  "LH": "#ef4444",
  "PSH": "#3b82f6",
  "SPALI": "#22c55e",
  "QH": "#a855f7",
  "SIRI": "#f59e0b",
  "AP": "#ec4899",
  "SC": "#14b8a6"
};

const filters = {
  markerLabel: 'price',
  types: ['Home', 'Townhome', 'Condo'],
  minPrice: 0,
  maxPrice: 50,
  minYear: 2018,
  maxYear: 2026,
  developers: ['LH', 'PSH', 'SPALI', 'QH', 'SIRI', 'AP', 'SC']
};

document.addEventListener('DOMContentLoaded', () => {
  initMap();
  initSliders();
  setupEventListeners();
  loadData();
});

function initMap() {
  map = L.map('map', {
    zoomControl: false,
    attributionControl: false
  }).setView([13.7563, 100.5018], 11);

  L.tileLayer('https://{s}.basemaps.cartocdn.com/dark_all/{z}/{x}/{y}{r}.png', {
    subdomains: 'abcd',
    maxZoom: 20
  }).addTo(map);

  L.control.zoom({ position: 'bottomright' }).addTo(map);
  markersLayer.addTo(map);
}

function initSliders() {
  const priceSlider = document.getElementById('price-slider');
  noUiSlider.create(priceSlider, {
    start: [0, 50],
    connect: true,
    range: { 'min': 0, 'max': 50 },
    step: 0.5,
    format: { to: v => v.toFixed(1), from: Number }
  });

  priceSlider.noUiSlider.on('update', (values) => {
    document.getElementById('price-min').innerText = values[0];
    document.getElementById('price-max').innerText = values[1] >= 50 ? '50+' : values[1];
    filters.minPrice = parseFloat(values[0]);
    filters.maxPrice = parseFloat(values[1]);
    renderMarkers();
  });

  const yearSlider = document.getElementById('year-slider');
  noUiSlider.create(yearSlider, {
    start: [2018, 2026],
    connect: true,
    range: { 'min': 2018, 'max': 2026 },
    step: 1,
    format: { to: v => Math.round(v), from: Number }
  });

  yearSlider.noUiSlider.on('update', (values) => {
    document.getElementById('year-min').innerText = values[0];
    document.getElementById('year-max').innerText = values[1];
    filters.minYear = parseInt(values[0]);
    filters.maxYear = parseInt(values[1]);
    renderMarkers();
  });
}

function setupEventListeners() {
  document.querySelectorAll('input[name="marker-label"]').forEach(radio => {
    radio.addEventListener('change', (e) => {
      filters.markerLabel = e.target.value;
      renderMarkers();
    });
  });

  document.querySelectorAll('#type-filters input').forEach(cb => {
    cb.addEventListener('change', () => {
      filters.types = Array.from(document.querySelectorAll('#type-filters input:checked')).map(el => el.value);
      renderMarkers();
    });
  });

  document.querySelectorAll('#developer-filters input').forEach(cb => {
    cb.addEventListener('change', () => {
      filters.developers = Array.from(document.querySelectorAll('#developer-filters input:checked')).map(el => el.value);
      renderMarkers();
    });
  });

  document.getElementById('showUnmappedBtn').addEventListener('click', () => {
    const modal = document.getElementById('unmappedModal');
    const list = document.getElementById('unmappedList');
    list.innerHTML = '';
    
    const unmapped = allProperties.filter(p => p.is_fallback);
    unmapped.forEach(p => {
      const li = document.createElement('li');
      li.innerHTML = `
        <span class="unmapped-name"><strong>${p.name}</strong> <span class="unmapped-dev">(${p.developer})</span></span>
        <a href="https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(p.name + ' Bangkok Thailand')}" target="_blank" class="modal-search-btn">Search Map</a>
      `;
      list.appendChild(li);
    });
    
    modal.classList.remove('hidden');
  });

  document.getElementById('closeModalBtn').addEventListener('click', () => {
    document.getElementById('unmappedModal').classList.add('hidden');
  });
}

async function loadData() {
  try {
    const res = await fetch('/properties.json');
    allProperties = await res.json();
    renderMarkers();
  } catch (error) {
    console.error("Failed to load properties:", error);
  }
}

function renderMarkers() {
  if (!map) return;
  markersLayer.clearLayers();
  
  let visibleCount = 0;

  allProperties.forEach(prop => {
    if (!filters.types.includes(prop.type)) return;
    if (!filters.developers.includes(prop.developer)) return;
    if (prop.year < filters.minYear || prop.year > filters.maxYear) return;
    if (prop.price_mb < filters.minPrice) return;
    if (filters.maxPrice < 50 && prop.price_mb > filters.maxPrice) return;

    visibleCount++;
    
    const bgColor = devColors[prop.developer] || '#333';
    
    let typeIcon = '🏢';
    if(prop.type === 'Home' || prop.type === 'Townhome') typeIcon = '🏡';
    
    const labelText = filters.markerLabel === 'price' 
      ? `${typeIcon} > ${prop.price_mb}M` 
      : `${typeIcon} ${prop.developer}`;
    
    const customIcon = L.divIcon({
      className: 'custom-icon',
      html: `<div class="price-marker" style="background-color: ${bgColor}; border-color: ${bgColor};">${labelText}</div>`,
      iconSize: null,
      iconAnchor: [0, 0],
      popupAnchor: [0, -32]
    });

    const marker = L.marker([prop.lat, prop.lon], { icon: customIcon });

    let unitHtml = '';
    if (prop.unit_types && prop.unit_types.length > 0) {
      unitHtml = '<div class="unit-breakdown">';
      prop.unit_types.forEach(u => {
        unitHtml += `
          <div class="unit-row">
            <span class="unit-type">${u.type}</span>
            <span class="unit-price">${u.price_mb}M</span>
          </div>
        `;
      });
      unitHtml += '</div>';
    }

    const popupContent = `
      <div class="popup-card">
        <img src="${prop.image}" class="popup-img" alt="${prop.name}">
        <div class="popup-info">
          <div class="popup-title">${prop.name}</div>
          <div class="popup-dev">${prop.developer} • ${prop.type} • ${prop.city}</div>
          <div class="popup-details">
            <span class="popup-price">${typeIcon} Start ${prop.price_mb} MB</span>
            <span class="popup-year">Units: ${prop.total_units || 'N/A'} • Built: ${prop.year}</span>
          </div>
          ${unitHtml}
          <div class="button-group">
            ${prop.source_url ? `<a href="${prop.source_url}" target="_blank" class="action-btn source-btn">Official Source</a>` : ''}
            <a href="https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(prop.name + ' Bangkok Thailand')}" target="_blank" class="action-btn map-btn">Google Maps</a>
          </div>
        </div>
      </div>
    `;

    marker.bindPopup(popupContent, {
      className: 'premium-popup'
    });

    markersLayer.addLayer(marker);
  });

  document.getElementById('result-count').textContent = visibleCount;
}
