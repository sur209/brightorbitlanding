(() => {
  'use strict';

  if (location.origin !== 'https://brightorbitgames.com' || window.self !== window.top) return;

  const measurementId = 'G-NGCGMHH5L3';
  const consentKey = 'bright-orbit-analytics';
  const disableKey = 'ga-disable-' + measurementId;
  const advertisingConsent = {
    ad_storage: 'denied',
    ad_user_data: 'denied',
    ad_personalization: 'denied'
  };
  const optInTimeZones = new Set([
    'Atlantic/Azores',
    'Atlantic/Canary',
    'Atlantic/Faroe',
    'Atlantic/Madeira',
    'Atlantic/Reykjavik',
    'Asia/Nicosia',
    'Arctic/Longyearbyen',
    'America/Guadeloupe',
    'America/Martinique',
    'America/Cayenne',
    'Indian/Reunion',
    'Indian/Mayotte',
    'WET',
    'CET',
    'EET',
    'MET',
    'GB',
    'GB-Eire',
    'Eire',
    'Portugal',
    'Poland',
    'Iceland'
  ]);

  function isOptInRegion() {
    try {
      const tz = Intl.DateTimeFormat().resolvedOptions().timeZone || '';
      return tz.startsWith('Europe/') || optInTimeZones.has(tz);
    } catch {
      return false;
    }
  }

  const optInRequired = isOptInRegion() || navigator.globalPrivacyControl === true;
  const labels = {
    en: {
      title: 'Analytics cookies',
      description: 'We use Google Analytics to understand which pages and games people visit. You can play either way.',
      privacy: 'Privacy policy',
      reject: 'Reject analytics',
      accept: 'Allow analytics'
    },
    es: {
      title: 'Cookies de analítica',
      description: 'Usamos Google Analytics para saber qué páginas y juegos se visitan. Podés jugar con cualquiera de las opciones.',
      privacy: 'Política de privacidad',
      reject: 'Rechazar analítica',
      accept: 'Permitir analítica'
    },
    pt: {
      title: 'Cookies de análise',
      description: 'Usamos o Google Analytics para saber quais páginas e jogos são visitados. Você pode jogar com qualquer uma das opções.',
      privacy: 'Política de privacidade',
      reject: 'Recusar análise',
      accept: 'Permitir análise'
    }
  };
  const requestedLanguage = new URLSearchParams(location.search).get('lang');
  const language = (requestedLanguage || document.documentElement.lang || 'en').toLowerCase().split('-')[0];
  const copy = Object.hasOwn(labels, language) ? labels[language] : labels.en;

  let tagStarted = false;
  let choice = null;
  let panel;
  let opener;
  const pendingEvents = [];

  window.dataLayer = window.dataLayer || [];

  function gtag() {
    window.dataLayer.push(arguments);
  }

  window.bogAnalyticsEnabled = function bogAnalyticsEnabled() {
    return choice === 'granted';
  };

  window.bogTrack = function bogTrack(eventName, params) {
    if (!eventName || typeof eventName !== 'string') return;
    const payload = params && typeof params === 'object' ? { ...params } : {};
    if (choice === 'granted') {
      gtag('event', eventName, payload);
      return;
    }
    if (choice === null && pendingEvents.length < 20) {
      pendingEvents.push([eventName, payload]);
    }
  };

  function flushPendingEvents() {
    while (pendingEvents.length) {
      const [name, payload] = pendingEvents.shift();
      gtag('event', name, payload);
    }
  }

  gtag('consent', 'default', { ...advertisingConsent, analytics_storage: optInRequired ? 'denied' : 'granted' });

  function enableAnalytics() {
    window[disableKey] = false;
    gtag('consent', 'update', { ...advertisingConsent, analytics_storage: 'granted' });
    if (tagStarted) return;
    tagStarted = true;

    const referrer = document.referrer ? new URL(document.referrer) : null;
    const utmKeys = ['utm_source', 'utm_medium', 'utm_campaign', 'utm_content', 'utm_term'];
    const incomingParams = new URLSearchParams(location.search);
    const campaignParams = new URLSearchParams();
    for (const key of utmKeys) {
      const value = incomingParams.get(key);
      if (value) campaignParams.set(key, value.slice(0, 100));
    }
    const campaignQuery = campaignParams.toString();
    gtag('js', new Date());
    gtag('config', measurementId, {
      allow_google_signals: false,
      allow_ad_personalization_signals: false,
      cookie_domain: 'none',
      cookie_flags: 'SameSite=Lax;Secure',
      page_location: location.origin + location.pathname + (campaignQuery ? '?' + campaignQuery : ''),
      page_referrer: referrer ? referrer.origin : ''
    });

    const tag = document.createElement('script');
    tag.async = true;
    tag.src = 'https://www.googletagmanager.com/gtag/js?id=' + measurementId;
    document.head.append(tag);
  }

  function applyChoice(value) {
    if (value === choice) {
      window[disableKey] = value !== 'granted';
      return;
    }
    choice = value;
    if (value === 'granted') {
      enableAnalytics();
      flushPendingEvents();
      return;
    }

    pendingEvents.length = 0;
    window[disableKey] = true;
    if (tagStarted) gtag('consent', 'update', { ...advertisingConsent, analytics_storage: 'denied' });
    for (const name of ['_ga', '_ga_' + measurementId.slice(2)]) {
      document.cookie = name + '=; Max-Age=0; Path=/; SameSite=Lax; Secure';
    }
  }

  function saveChoice(value) {
    try {
      localStorage.setItem(consentKey, value);
    } catch {
      // Browsers that block storage can still apply the choice on this page.
    }
    applyChoice(value);
    panel.hidden = true;
    opener?.focus();
    opener = undefined;
  }

  function showPreferences(trigger) {
    opener = trigger;
    if (!panel) {
      panel = document.createElement('aside');
      panel.className = 'bog-analytics';
      panel.setAttribute('aria-label', copy.title);

      const heading = document.createElement('strong');
      heading.textContent = copy.title;
      const description = document.createElement('p');
      description.textContent = copy.description;
      const privacy = document.createElement('a');
      privacy.href = '/website-privacy.html';
      privacy.textContent = copy.privacy;

      const actions = document.createElement('div');
      actions.className = 'bog-analytics-actions';
      for (const [value, label] of [['denied', copy.reject], ['granted', copy.accept]]) {
        const button = document.createElement('button');
        button.type = 'button';
        button.textContent = label;
        button.addEventListener('click', () => saveChoice(value));
        actions.append(button);
      }
      panel.append(heading, description, privacy, actions);
      document.body.append(panel);
    }
    panel.hidden = false;
    if (trigger) panel.querySelector('button').focus();
  }

  function readChoice(value) {
    return value === 'granted' || value === 'denied' ? value : null;
  }

  function resolveChoice(stored) {
    if (stored) return stored;
    return optInRequired ? null : 'granted';
  }

  try {
    applyChoice(resolveChoice(readChoice(localStorage.getItem(consentKey))));
  } catch {
    applyChoice(resolveChoice(null));
  }

  for (const button of document.querySelectorAll('[data-analytics-preferences]')) {
    button.hidden = false;
    button.addEventListener('click', () => showPreferences(button));
  }

  if (!choice && location.pathname !== '/website-privacy.html') showPreferences();

  window.addEventListener('storage', event => {
    if (event.key !== consentKey && event.key !== null) return;
    applyChoice(resolveChoice(readChoice(event.newValue)));
    if (choice && panel) panel.hidden = true;
    if (!choice && location.pathname !== '/website-privacy.html') showPreferences();
  });
})();
