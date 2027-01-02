(function () {
      'use strict';

      const STORAGE_KEY = 'chronoEventMulti_v2';
      const THEME_KEY = 'chronoEventTheme_v1';
      const THERMAL_COLOR_STOPS = [
        { remaining: 100, color: [6, 182, 212] },
        { remaining: 78, color: [59, 130, 246] },
        { remaining: 52, color: [16, 185, 129] },
        { remaining: 26, color: [245, 158, 11] },
        { remaining: 12, color: [249, 115, 22] },
        { remaining: 0, color: [220, 38, 38] }
      ];
      const BUILTIN_BACKGROUNDS = [
        { value: 'night', label: 'Nuit profonde', previewClass: 'poster-background-night' },
        { value: 'amber', label: 'Ambre cinéma', previewClass: 'poster-background-amber' },
        { value: 'emerald', label: 'Émeraude', previewClass: 'poster-background-emerald' },
        { value: 'light', label: 'Clair minimaliste', previewClass: 'poster-background-light' }
      ];
      const BACKGROUND_IMAGE_FILES = ['bg-one.jpg', 'bg-two.jpg'];
      const BACKGROUND_ASSETS = BACKGROUND_IMAGE_FILES.map(fileName => ({
        fileName,
        value: `asset:${fileName}`,
        legacyValue: fileName.replace(/\.[^.]+$/, ''),
        url: `assets/background/${encodeURIComponent(fileName)}`
      }));

      // Utilitaires date / heure locale
      function getThermalColor(remainingPercent) {
        const remaining = Math.max(0, Math.min(100, remainingPercent));
        for (let i = 0; i < THERMAL_COLOR_STOPS.length - 1; i++) {
          const start = THERMAL_COLOR_STOPS[i];
          const end = THERMAL_COLOR_STOPS[i + 1];
          if (remaining > start.remaining || remaining < end.remaining) continue;
          const progress = (start.remaining - remaining) / (start.remaining - end.remaining);
          const color = start.color.map((channel, index) =>
            Math.round(channel + (end.color[index] - channel) * progress)
          );
          return `rgb(${color.join(', ')})`;
        }
        return 'rgb(220, 38, 38)';
      }

      function toDateStr(d) {
        return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
      }
      function toTimeStr(d) {
        return `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
      }
      function parseEventDateTime(dateStr, timeStr, referenceTimeStr = null) {
        const date = new Date(`${dateStr}T${timeStr}:00`);
        if (Number.isNaN(date.getTime())) return NaN;
        const time = timeToMinutes(timeStr);
        const referenceTime = referenceTimeStr ? timeToMinutes(referenceTimeStr) : null;
        if (time !== null && referenceTime !== null && time < referenceTime) {
          date.setDate(date.getDate() + 1);
        }
        return date.getTime();
      }
      function eventStartMs(evt) {
        return parseEventDateTime(evt.date, evt.startTime);
      }
      function eventEndMs(evt) {
        return parseEventDateTime(evt.date, evt.endTime, evt.startTime);
      }
      function stepStartMs(evt, step) {
        return parseEventDateTime(evt.date, step.startTime, evt.startTime);
      }
      function stepEndMs(evt, step) {
        return parseEventDateTime(evt.date, step.endTime, step.startTime);
      }
      function escapeHtml(str) {
        return String(str || '')
          .replace(/&/g, '&amp;')
          .replace(/</g, '&lt;')
          .replace(/>/g, '&gt;')
          .replace(/"/g, '&quot;')
          .replace(/'/g, '&#039;');
      }

      // Données de démonstration (un événement imminent/en cours + un événement futur)
      function getDefaultState() {
        const now = new Date();
        const soonStart = new Date(now.getTime() - 2 * 60 * 1000); // A commencé il y a 2 min
        const s1End = new Date(soonStart.getTime() + 4 * 60 * 1000); // Étape 1 finit dans ~2 min (idéal pour tester la transition !)
        const s2End = new Date(s1End.getTime() + 15 * 60 * 1000);
        const s3End = new Date(s2End.getTime() + 20 * 60 * 1000);

        const futureDate = new Date(now.getTime() + 5 * 24 * 60 * 60 * 1000);

        return {
          selectedEventId: 'evt-live-demo',
          settings: {
            warningThresholdSec: 120,
            transitionMessage: 'La prochaine étape va bientôt commencer, merci de conclure',
            poster: {
              font: 'modern',
              anim: 'fade',
              animTarget: 'both',
              theme: 'night',
              showSeconds: true,
              fontScale: 100,
              blinkOnWarning: true
            }
          },
          events: [
            {
              id: 'evt-live-demo',
              title: 'Session Produit (Démo en cours)',
              date: toDateStr(soonStart),
              startTime: toTimeStr(soonStart),
              endTime: toTimeStr(s3End),
              location: 'Melun — Salle Lumière',
              description: 'Exemple en direct : la première étape se termine bientôt pour illustrer le message de transition.',
              steps: [
                { id: 'st-1', startTime: toTimeStr(soonStart), endTime: toTimeStr(s1End), title: 'Mot d’accueil & objectifs', note: 'Introduction rapide avec toute l’équipe.' },
                { id: 'st-2', startTime: toTimeStr(s1End), endTime: toTimeStr(s2End), title: 'Présentation des nouveautés', note: 'Démonstration live des fonctionnalités.' },
                { id: 'st-3', startTime: toTimeStr(s2End), endTime: toTimeStr(s3End), title: 'Questions & réponses', note: 'Échanges ouverts avec les participants.' }
              ]
            },
            {
              id: 'evt-future-demo',
              title: 'Conférence Annuelle 2027',
              date: toDateStr(futureDate),
              startTime: '09:00',
              endTime: '17:00',
              location: 'Paris — Auditorium Central',
              description: 'Journée complète de keynotes, d’ateliers collaboratifs et de networking.',
              steps: [
                { id: 'sf-1', startTime: '09:00', endTime: '09:30', title: 'Accueil & café', note: 'Retrait des badges dans le hall.' },
                { id: 'sf-2', startTime: '09:30', endTime: '10:30', title: 'Keynote d’ouverture', note: 'Bilan et cap 2027.' },
                { id: 'sf-3', startTime: '10:30', endTime: '12:00', title: 'Ateliers thématiques', note: 'Design, Tech & Produit.' },
                { id: 'sf-4', startTime: '12:00', endTime: '13:30', title: 'Pause déjeuner', note: 'Buffet convivial.' }
              ]
            }
          ]
        };
      }

      let state = loadState();
      const backgroundAssets = BACKGROUND_ASSETS;
      let confirmCallback = null;
      let lastPosterValues = { minutes: null, seconds: null };
      let wakeLockSentinel = null;
      let pendingEventBackgroundImage = null;
      let pendingEventSteps = [];
      let editingPendingStepId = null;
      let runtimeOffsetMs = 0;
      let runtimeFrozenMs = null;
      let runtimeStarted = true;
      let runtimeHoldStepId = null;
      let runtimeHoldStartedAt = null;
      let runtimeNextChoiceShownFor = null;
      let runtimeCatchupPending = null;
      let posterClockContext = null;

      function timeToMinutes(time) {
        if (!time || !/^([01]\d|2[0-3]):[0-5]\d$/.test(time)) return null;
        const [hours, minutes] = time.split(':').map(Number);
        return hours * 60 + minutes;
      }

      function intervalMinutes(start, end) {
        const startMinutes = timeToMinutes(start);
        const endMinutes = timeToMinutes(end);
        if (startMinutes === null || endMinutes === null) return null;
        return endMinutes >= startMinutes ? endMinutes - startMinutes : (24 * 60 - startMinutes) + endMinutes;
      }

      async function acquirePosterWakeLock() {
        if (!('wakeLock' in navigator) || !el.posterView.classList.contains('is-active')) return;
        try {
          wakeLockSentinel = await navigator.wakeLock.request('screen');
          wakeLockSentinel.addEventListener('release', () => {
            wakeLockSentinel = null;
          });
        } catch (err) {
          console.warn('Wake Lock indisponible:', err);
        }
      }

      async function releasePosterWakeLock() {
        if (!wakeLockSentinel) return;
        try {
          await wakeLockSentinel.release();
        } catch (err) {
          console.warn('Impossible de libérer Wake Lock:', err);
        }
        wakeLockSentinel = null;
      }

      function loadState() {
        try {
          const raw = localStorage.getItem(STORAGE_KEY);
          if (!raw) return getDefaultState();
          const parsed = JSON.parse(raw);
          if (!parsed || !Array.isArray(parsed.events)) return getDefaultState();
          return parsed;
        } catch (err) {
          return getDefaultState();
        }
      }

      function saveState() {
        try {
          localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
        } catch (err) {
          console.error('Erreur localStorage:', err);
        }
      }

      function getSelectedEvent() {
        return state.events.find(e => e.id === state.selectedEventId) || state.events[0] || null;
      }

      // Références DOM
      const el = {
        eventsCountLabel: document.getElementById('events-count-label'),
        eventsList: document.getElementById('events-list'),
        btnAddEvent: document.getElementById('btn-add-event'),
        btnAddEventEmpty: document.getElementById('btn-add-event-empty'),
        btnResetApp: document.getElementById('btn-reset-app'),
        emptyEventState: document.getElementById('empty-event-state'),
        activeWorkspace: document.getElementById('active-event-workspace'),
        eventStatusBadge: document.getElementById('event-status-badge'),
        eventScheduleDisplay: document.getElementById('event-schedule-display'),
        eventTitleDisplay: document.getElementById('event-title-display'),
        eventLocationDisplay: document.getElementById('event-location-display'),
        eventDescDisplay: document.getElementById('event-desc-display'),
        btnEditEvent: document.getElementById('btn-edit-event'),
        btnDeleteEvent: document.getElementById('btn-delete-event'),
        countdownPhaseLabel: document.getElementById('countdown-phase-label'),
        countdownStepRange: document.getElementById('countdown-step-range'),
        transitionBanner: document.getElementById('transition-banner'),
        transitionBannerText: document.getElementById('transition-banner-text'),
        countdownGrid: document.getElementById('countdown-grid'),
        cdDaysCard: document.getElementById('cd-days-card'),
        cdHoursCard: document.getElementById('cd-hours-card'),
        cdDays: document.getElementById('cd-days'),
        cdHours: document.getElementById('cd-hours'),
        cdMinutes: document.getElementById('cd-minutes'),
        cdSeconds: document.getElementById('cd-seconds'),
        countdownFinishedBox: document.getElementById('countdown-finished-box'),
        progressLabel: document.getElementById('progress-label'),
        progressPercent: document.getElementById('progress-percent'),
        progressBar: document.getElementById('progress-bar'),
        nextStepHint: document.getElementById('next-step-hint'),
        timelineSummary: document.getElementById('timeline-summary'),
        timelineContainer: document.getElementById('timeline-container'),
        btnToggleStepForm: document.getElementById('btn-toggle-step-form'),
        stepForm: document.getElementById('step-form'),
        stepFormTitle: document.getElementById('step-form-title'),
        stepId: document.getElementById('step-id'),
        stepStart: document.getElementById('step-start'),
        stepEnd: document.getElementById('step-end'),
        stepTitle: document.getElementById('step-title'),
        stepNote: document.getElementById('step-note'),
        stepDuration: document.getElementById('step-duration'),
        stepMin: document.getElementById('step-min'),
        stepLocked: document.getElementById('step-locked'),
        stepSequence: document.getElementById('step-sequence'),
        btnCancelStep: document.getElementById('btn-cancel-step'),
        btnTheme: document.getElementById('btn-theme'),
        btnCopy: document.getElementById('btn-copy'),
        btnOpenPoster: document.getElementById('btn-open-poster'),
        btnClosePoster: document.getElementById('btn-close-poster'),
        btnPosterFullscreen: document.getElementById('btn-poster-fullscreen'),
        btnPosterGear: document.getElementById('btn-poster-gear'),
        posterView: document.getElementById('poster-view'),
        posterControlsPanel: document.getElementById('poster-controls-panel'),
        posterStatusDot: document.getElementById('poster-status-dot'),
        posterStatusText: document.getElementById('poster-status-text'),
        posterEventTitle: document.getElementById('poster-event-title'),
        posterPhaseMessage: document.getElementById('poster-phase-message'),
        posterTransitionBanner: document.getElementById('poster-transition-banner'),
        posterTransitionText: document.getElementById('poster-transition-text'),
        posterCountdownWrap: document.getElementById('poster-countdown-wrap'),
        posterClockSeparators: document.getElementById('poster-clock-separators'),
        posterDaysBlock: document.getElementById('poster-days-block'),
        posterHoursBlock: document.getElementById('poster-hours-block'),
        posterMinutesBlock: document.getElementById('poster-minutes-block'),
        posterDays: document.getElementById('poster-days'),
        posterHours: document.getElementById('poster-hours'),
        posterMinutes: document.getElementById('poster-minutes'),
        posterSeconds: document.getElementById('poster-seconds'),
        posterSecBlock: document.getElementById('poster-sec-block'),
        posterFinishedWrap: document.getElementById('poster-finished-wrap'),
        posterNextStep: document.getElementById('poster-next-step'),
        posterNextTime: document.getElementById('poster-next-time'),
        posterNextTitle: document.getElementById('poster-next-title'),
        posterProgressBar: document.getElementById('poster-progress-bar'),
        posterThermalBar: document.getElementById('poster-thermal-bar'),
        posterThermalPercent: document.getElementById('poster-thermal-percent'),
        posterSelectFont: document.getElementById('poster-select-font'),
        posterSelectAnim: document.getElementById('poster-select-anim'),
        posterSelectTarget: document.getElementById('poster-select-target'),
        posterBackgroundPicker: document.getElementById('poster-background-picker'),
        posterRangeFontSize: document.getElementById('poster-range-font-size'),
        posterFontSizeValue: document.getElementById('poster-font-size-value'),
        btnFontDec: document.getElementById('btn-font-dec'),
        btnFontInc: document.getElementById('btn-font-inc'),
        posterInputWarningSec: document.getElementById('poster-input-warning-sec'),
        posterInputWarningMsg: document.getElementById('poster-input-warning-msg'),
        posterToggleSeconds: document.getElementById('poster-toggle-seconds'),
        posterToggleBlink: document.getElementById('poster-toggle-blink'),
        posterRuntimeMode: document.getElementById('poster-runtime-mode'),
        btnPosterGo: document.getElementById('btn-poster-go'),
        btnPosterPause: document.getElementById('btn-poster-pause'),
        btnPosterPlus1: document.getElementById('btn-poster-plus-1'),
        btnPosterPlus5: document.getElementById('btn-poster-plus-5'),
        btnPosterPass: document.getElementById('btn-poster-pass'),
        posterNextChoice: document.getElementById('poster-next-choice'),
        posterNextChoiceText: document.getElementById('poster-next-choice-text'),
        btnPosterNextAuto: document.getElementById('btn-poster-next-auto'),
        btnPosterNextGo: document.getElementById('btn-poster-next-go'),
        posterCatchupPanel: document.getElementById('poster-catchup-panel'),
        posterCatchupText: document.getElementById('poster-catchup-text'),
        btnCatchupOne: document.getElementById('btn-catchup-one'),
        btnCatchupDistribute: document.getElementById('btn-catchup-distribute'),
        btnCatchupDelay: document.getElementById('btn-catchup-delay'),
        btnCatchupIgnore: document.getElementById('btn-catchup-ignore'),
        eventModal: document.getElementById('event-modal'),
        eventModalTitle: document.getElementById('event-modal-title'),
        eventForm: document.getElementById('event-form'),
        editEventId: document.getElementById('edit-event-id'),
        inputEventTitle: document.getElementById('input-event-title'),
        inputEventDate: document.getElementById('input-event-date'),
        inputEventStart: document.getElementById('input-event-start'),
        inputEventEnd: document.getElementById('input-event-end'),
        eventDurationDisplay: document.getElementById('event-duration-display'),
        inputEventLocation: document.getElementById('input-event-location'),
        inputEventDesc: document.getElementById('input-event-desc'),
        inputEventMode: document.getElementById('input-event-mode'),
        inputEventBackground: document.getElementById('input-event-background'),
        eventBackgroundPicker: document.getElementById('event-background-picker'),
        inputEventBackgroundImage: document.getElementById('input-event-background-image'),
        eventBackgroundUploadWrap: document.getElementById('event-background-upload-wrap'),
        eventBackgroundPreview: document.getElementById('event-background-preview'),
        eventDraftSteps: document.getElementById('event-draft-steps'),
        eventDraftStepId: document.getElementById('event-draft-step-id'),
        eventDraftStepStart: document.getElementById('event-draft-step-start'),
        eventDraftStepEnd: document.getElementById('event-draft-step-end'),
        eventDraftStepDuration: document.getElementById('event-draft-step-duration'),
        eventDraftStepMin: document.getElementById('event-draft-step-min'),
        eventDraftStepLocked: document.getElementById('event-draft-step-locked'),
        eventDraftStepSequence: document.getElementById('event-draft-step-sequence'),
        eventDraftStepTitle: document.getElementById('event-draft-step-title'),
        eventDraftStepNote: document.getElementById('event-draft-step-note'),
        btnEventDraftStepAdd: document.getElementById('btn-event-draft-step-add'),
        btnCloseModal: document.getElementById('btn-close-modal'),
        btnCancelModal: document.getElementById('btn-cancel-modal'),
        toast: document.getElementById('toast'),
        toastText: document.getElementById('toast-text'),
        confirmModal: document.getElementById('confirm-modal'),
        confirmTitle: document.getElementById('confirm-title'),
        confirmMessage: document.getElementById('confirm-message'),
        btnConfirmCancel: document.getElementById('btn-confirm-cancel'),
        btnConfirmOk: document.getElementById('btn-confirm-ok'),
      };

      // Toast & Confirmation (zéro alert/confirm)
      let toastTimeout;
      function showToast(msg) {
        el.toastText.textContent = msg;
        el.toast.classList.remove('opacity-0', 'translate-y-2');
        el.toast.classList.add('opacity-100', 'translate-y-0');
        clearTimeout(toastTimeout);
        toastTimeout = setTimeout(() => {
          el.toast.classList.add('opacity-0', 'translate-y-2');
          el.toast.classList.remove('opacity-100', 'translate-y-0');
        }, 2500);
      }

      function openConfirm(title, message, onConfirm) {
        el.confirmTitle.textContent = title;
        el.confirmMessage.textContent = message;
        confirmCallback = onConfirm;
        el.confirmModal.classList.remove('hidden');
        el.confirmModal.classList.add('flex');
      }
      function closeConfirm() {
        el.confirmModal.classList.add('hidden');
        el.confirmModal.classList.remove('flex');
        confirmCallback = null;
      }

      // Thème clair / sombre dashboard
      function initTheme() {
        const saved = localStorage.getItem(THEME_KEY);
        if (saved === 'dark' || (!saved && window.matchMedia('(prefers-color-scheme: dark)').matches)) {
          document.documentElement.classList.add('dark');
        }
      }
      function toggleTheme() {
        const isDark = document.documentElement.classList.toggle('dark');
        localStorage.setItem(THEME_KEY, isDark ? 'dark' : 'light');
      }

      // Calcul du statut global d'un événement
      function getEventStatus(evt, nowMs = Date.now()) {
        const start = eventStartMs(evt);
        const end = eventEndMs(evt);
        if (nowMs < start) return 'upcoming';
        if (nowMs >= start && nowMs <= end) return 'live';
        return 'finished';
      }

      function formatDateShortFR(dateStr) {
        const dt = new Date(`${dateStr}T12:00:00`);
        if (isNaN(dt.getTime())) return dateStr;
        return new Intl.DateTimeFormat('fr-FR', { day: 'numeric', month: 'short', year: 'numeric' }).format(dt);
      }

      function formatEventTimeRange(evt) {
        const endDate = toDateStr(new Date(eventEndMs(evt)));
        const endDateLabel = endDate !== evt.date ? ` (${formatDateShortFR(endDate)})` : '';
        return `${evt.startTime} – ${evt.endTime}${endDateLabel}`;
      }

      function formatEventSchedule(evt) {
        const endDate = toDateStr(new Date(eventEndMs(evt)));
        const dateRange = endDate !== evt.date
          ? `${formatDateShortFR(evt.date)} ${evt.startTime} – ${formatDateShortFR(endDate)} ${evt.endTime}`
          : `${formatDateShortFR(evt.date)} • ${evt.startTime} – ${evt.endTime}`;
        return dateRange;
      }

      function formatStepEndLabel(evt, step) {
        const endDate = toDateStr(new Date(stepEndMs(evt, step)));
        const startDate = toDateStr(new Date(stepStartMs(evt, step)));
        const dateLabel = endDate !== startDate ? ` (${formatDateShortFR(endDate)})` : '';
        return `→ ${step.endTime}${dateLabel}`;
      }

      function formatStepStartLabel(evt, step) {
        const startDate = toDateStr(new Date(stepStartMs(evt, step)));
        const dateLabel = startDate !== evt.date ? ` (${formatDateShortFR(startDate)})` : '';
        return `${step.startTime}${dateLabel}`;
      }

      function formatStepTimeRange(evt, step) {
        return `${formatStepStartLabel(evt, step)} – ${formatStepEndLabel(evt, step).replace('→ ', '')}`;
      }

      // Calcul intelligent des 3 phases + transition pour l'événement actif
      function computePhase(evt, nowMs = Date.now()) {
        const startMs = eventStartMs(evt);
        const endMs = eventEndMs(evt);
        const warningMs = (state.settings.warningThresholdSec || 120) * 1000;
        const steps = Array.isArray(evt.steps) ? evt.steps : [];

        // Phase 1 : Avant le début
        if (nowMs < startMs) {
          return {
            phase: 'before',
            badge: 'À venir',
            phaseLabel: 'Votre programme commence dans',
            stepRange: `Début prévu à ${evt.startTime}`,
            remainingMs: startMs - nowMs,
            progressPct: 0,
            isWarning: false,
            activeStep: null,
            nextStep: steps[0] || null
          };
        }

        // Phase 3 : Après la fin
        if (nowMs > endMs) {
          return {
            phase: 'finished',
            badge: 'Terminé',
            phaseLabel: 'Programme terminé',
            stepRange: formatEventTimeRange(evt),
            remainingMs: 0,
            progressPct: 100,
            isWarning: false,
            activeStep: null,
            nextStep: null
          };
        }

        // Phase 2 : Pendant l'événement -> recherche de l'étape active
        for (let i = 0; i < steps.length; i++) {
          const st = steps[i];
          const sStart = stepStartMs(evt, st);
          const sEnd = stepEndMs(evt, st);
          if (nowMs >= sStart && nowMs < sEnd) {
            const rem = sEnd - nowMs;
            const total = Math.max(1, sEnd - sStart);
            return {
              phase: 'during',
              badge: 'En cours',
              phaseLabel: `Étape en cours : ${st.title}`,
              stepRange: formatStepTimeRange(evt, st),
              remainingMs: rem,
              progressPct: Math.min(100, Math.max(0, Math.round(((nowMs - sStart) / total) * 100))),
              isWarning: rem <= warningMs,
              activeStep: st,
              nextStep: steps[i + 1] || null
            };
          }
        }

        // Entre deux étapes : trouver la prochaine étape
        const nextUpcoming = steps.find(st => stepStartMs(evt, st) > nowMs) || null;
        if (nextUpcoming) {
          const nStart = stepStartMs(evt, nextUpcoming);
          const rem = nStart - nowMs;
          return {
            phase: 'during',
            badge: 'En cours',
            phaseLabel: `Prochaine étape dans : ${nextUpcoming.title}`,
            stepRange: `Reprise à ${formatStepStartLabel(evt, nextUpcoming)}`,
            remainingMs: rem,
            progressPct: Math.min(100, Math.max(0, Math.round(((nowMs - startMs) / Math.max(1, endMs - startMs)) * 100))),
            isWarning: rem <= warningMs,
            activeStep: null,
            nextStep: nextUpcoming
          };
        }

        // Sinon temps restant jusqu'à la fin globale de l'événement
        const rem = endMs - nowMs;
        return {
          phase: 'during',
          badge: 'En cours',
          phaseLabel: 'Temps restant avant la fin du programme',
          stepRange: formatEventTimeRange(evt),
          remainingMs: rem,
          progressPct: Math.min(100, Math.max(0, Math.round(((nowMs - startMs) / Math.max(1, endMs - startMs)) * 100))),
          isWarning: rem <= warningMs,
          activeStep: null,
          nextStep: null
        };
      }

      // Rendu de la liste "Tous les événements"
      function renderEventsList() {
        const count = state.events.length;
        el.eventsCountLabel.textContent = `${count} événement${count > 1 ? 's' : ''}`;

        if (count === 0) {
          el.eventsList.innerHTML = `<div class="text-xs text-slate-400 text-center py-6 border border-dashed border-slate-200 dark:border-slate-700 rounded-2xl">Aucun événement enregistré.</div>`;
          return;
        }

        const nowMs = Date.now();
        el.eventsList.innerHTML = state.events.map(evt => {
          const isSelected = evt.id === state.selectedEventId;
          const status = getEventStatus(evt, nowMs);
          let badgeClass = 'bg-indigo-50 text-indigo-700 dark:bg-indigo-950/60 dark:text-indigo-300';
          let badgeText = 'À venir';
          if (status === 'live') {
            badgeClass = 'bg-emerald-50 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300';
            badgeText = 'En cours';
          } else if (status === 'finished') {
            badgeClass = 'bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-400';
            badgeText = 'Terminé';
          }

          const stepCount = (evt.steps || []).length;
          return `
            <button type="button" data-select-event="${escapeHtml(evt.id)}" class="w-full text-left rounded-2xl border p-3.5 transition space-y-2 ${isSelected ? 'bg-indigo-50/70 dark:bg-indigo-950/30 border-indigo-300 dark:border-indigo-700 shadow-sm' : 'bg-slate-50/60 dark:bg-slate-850/50 border-slate-200/70 dark:border-slate-800 hover:border-slate-300 dark:hover:border-slate-700'}">
              <div class="flex items-start justify-between gap-2">
                <span class="text-sm font-bold text-slate-900 dark:text-white leading-snug line-clamp-1">${escapeHtml(evt.title)}</span>
                <span class="shrink-0 px-2 py-0.5 rounded-md text-[10px] font-bold uppercase tracking-wide ${badgeClass}">${badgeText}</span>
              </div>
              <div class="flex flex-wrap items-center justify-between gap-1 text-[11px] text-slate-500 dark:text-slate-400 tabular-nums">
                <span>${escapeHtml(formatEventSchedule(evt))}</span>
                <span>${stepCount} étape${stepCount > 1 ? 's' : ''}</span>
              </div>
            </button>
          `;
        }).join('');
      }

      // Rendu des informations de l'événement actif
      function renderActiveEventHeader() {
        const evt = getSelectedEvent();
        if (!evt) {
          el.emptyEventState.classList.remove('hidden');
          el.activeWorkspace.classList.add('hidden');
          return;
        }
        el.emptyEventState.classList.add('hidden');
        el.activeWorkspace.classList.remove('hidden');

        el.eventTitleDisplay.textContent = evt.title;
        el.eventScheduleDisplay.textContent = formatEventSchedule(evt);
        if (evt.location) {
          el.eventLocationDisplay.classList.remove('hidden');
          el.eventLocationDisplay.innerHTML = `<svg class="w-4 h-4 text-slate-400 shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="2"><path stroke-linecap="round" stroke-linejoin="round" d="M17.657 16.657L13.414 20.9a1.998 1.998 0 01-2.827 0l-4.244-4.243a8 8 0 1111.314 0z"/><path stroke-linecap="round" stroke-linejoin="round" d="M15 11a3 3 0 11-6 0 3 3 0 016 0z"/></svg><span>${escapeHtml(evt.location)}</span>`;
        } else {
          el.eventLocationDisplay.classList.add('hidden');
        }
        el.eventDescDisplay.classList.toggle('hidden', !evt.description);
        el.eventDescDisplay.textContent = evt.description || '';
      }

      // Rendu du chronogramme avec boutons monter/descendre, modifier, supprimer
      function renderTimeline() {
        const evt = getSelectedEvent();
        if (!evt) return;
        const steps = evt.steps || [];
        const nowMs = Date.now();
        const warningMs = (state.settings.warningThresholdSec || 120) * 1000;

        el.timelineSummary.textContent = steps.length === 0
          ? 'Aucune étape programmée'
          : `${steps.length} étape${steps.length > 1 ? 's' : ''} programmée${steps.length > 1 ? 's' : ''}`;

        if (steps.length === 0) {
          el.timelineContainer.innerHTML = `<div class="text-center py-8 px-4 rounded-2xl border border-dashed border-slate-200 dark:border-slate-700 text-slate-500 dark:text-slate-400 text-sm">Ajoutez des étapes pour activer le compte à rebours par partie.</div>`;
          return;
        }

        el.timelineContainer.innerHTML = steps.map((st, idx) => {
          const sStart = stepStartMs(evt, st);
          const sEnd = stepEndMs(evt, st);

          let badge = `<span class="px-2 py-0.5 rounded-md text-[11px] font-semibold bg-indigo-50 text-indigo-700 dark:bg-indigo-950/60 dark:text-indigo-300">À venir</span>`;
          let cardClass = 'bg-slate-50/70 dark:bg-slate-850/60 border-slate-200/70 dark:border-slate-800';
          let dotClass = 'bg-indigo-500';

          if (nowMs >= sEnd) {
            badge = `<span class="px-2 py-0.5 rounded-md text-[11px] font-semibold bg-slate-200/70 text-slate-600 dark:bg-slate-800 dark:text-slate-400">Terminée</span>`;
            dotClass = 'bg-slate-400';
          } else if (nowMs >= sStart && nowMs < sEnd) {
            const rem = sEnd - nowMs;
            if (rem <= warningMs) {
              badge = `<span class="px-2 py-0.5 rounded-md text-[11px] font-semibold bg-amber-100 text-amber-800 dark:bg-amber-950/70 dark:text-amber-300 animate-pulse-soft">Bientôt terminée</span>`;
              cardClass = 'bg-amber-50/50 dark:bg-amber-950/20 border-amber-300 dark:border-amber-800';
              dotClass = 'bg-amber-500 ring-4 ring-amber-500/20';
            } else {
              badge = `<span class="px-2 py-0.5 rounded-md text-[11px] font-semibold bg-emerald-100 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300 animate-pulse-soft">En cours</span>`;
              cardClass = 'bg-emerald-50/40 dark:bg-emerald-950/20 border-emerald-200 dark:border-emerald-900/60';
              dotClass = 'bg-emerald-500 ring-4 ring-emerald-500/20';
            }
          }

          return `
            <div class="group flex items-start gap-3 sm:gap-4 rounded-2xl border p-4 transition ${cardClass}">
              <div class="w-24 shrink-0 pt-0.5 text-right tabular-nums">
                <div class="text-xs sm:text-sm font-bold text-slate-800 dark:text-slate-100">${escapeHtml(formatStepStartLabel(evt, st))}</div>
                <div class="text-[11px] text-slate-400">${escapeHtml(formatStepEndLabel(evt, st))}</div>
              </div>
              <div class="flex flex-col items-center self-stretch pt-1.5">
                <span class="w-2.5 h-2.5 rounded-full shrink-0 ${dotClass}"></span>
                ${idx < steps.length - 1 ? '<span class="w-px flex-1 bg-slate-200 dark:bg-slate-700 my-1"></span>' : ''}
              </div>
              <div class="flex-1 min-w-0">
                <div class="flex flex-wrap items-center gap-2">
                  <span class="text-sm sm:text-base font-semibold text-slate-900 dark:text-white">${escapeHtml(st.title)}</span>
                  ${badge}
                </div>
                ${st.note ? `<p class="mt-1 text-xs sm:text-sm text-slate-500 dark:text-slate-400">${escapeHtml(st.note)}</p>` : ''}
              </div>
              <div class="flex items-center gap-1 shrink-0">
                <button type="button" data-step-action="up" data-idx="${idx}" ${idx === 0 ? 'disabled' : ''} title="Monter" class="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 disabled:opacity-25">↑</button>
                <button type="button" data-step-action="down" data-idx="${idx}" ${idx === steps.length - 1 ? 'disabled' : ''} title="Descendre" class="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 disabled:opacity-25">↓</button>
                <button type="button" data-step-action="edit" data-id="${escapeHtml(st.id)}" title="Modifier" class="p-1.5 rounded-lg text-slate-500 hover:text-indigo-600 hover:bg-indigo-50 dark:hover:bg-indigo-950/50 transition">
                  <svg class="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="2"><path stroke-linecap="round" stroke-linejoin="round" d="M11 5H6a2 2 0 00-2 2v11a2 2 0 002 2h11a2 2 0 002-2v-5m-1.414-9.414a2 2 0 112.828 2.828L11.828 15H9v-2.828l8.586-8.586z"/></svg>
                </button>
                <button type="button" data-step-action="delete" data-id="${escapeHtml(st.id)}" title="Supprimer" class="p-1.5 rounded-lg text-slate-500 hover:text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/50 transition">
                  <svg class="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="2"><path stroke-linecap="round" stroke-linejoin="round" d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16"/></svg>
                </button>
              </div>
            </div>
          `;
        }).join('');
      }

      // Animation sur changement de chiffre dans la Vue Affiche
      function triggerDigitAnim(node, animType) {
        if (!animType || animType === 'none') return;
        node.classList.remove('anim-fade', 'anim-slide', 'anim-zoom');
        void node.offsetWidth;
        node.classList.add(`anim-${animType}`);
      }

      function updatePosterDigits(node, value, shouldAnimate, animType) {
        const characters = [...node.children];
        const nextDigits = String(value).split('');
        if (characters.length !== nextDigits.length) {
          node.replaceChildren(...nextDigits.map(digit => {
            const character = document.createElement('span');
            character.className = 'poster-digit-character';
            character.textContent = digit;
            return character;
          }));
          return;
        }
        nextDigits.forEach((digit, index) => {
          const character = characters[index];
          if (character.textContent === digit) return;
          character.textContent = digit;
          if (shouldAnimate) triggerDigitAnim(character, animType);
        });
      }

      function getBackgroundAsset(value) {
        return backgroundAssets.find(asset => asset.value === value || asset.legacyValue === value) || null;
      }

      function normalizedBackgroundValue(value) {
        return getBackgroundAsset(value)?.value || value;
      }

      function createBackgroundOption(value, label, previewClass, asset = null) {
        const button = document.createElement('button');
        button.type = 'button';
        button.className = 'poster-background-option';
        button.dataset.backgroundTheme = value;
        button.setAttribute('aria-label', label);
        button.setAttribute('aria-pressed', 'false');
        button.title = label;

        if (asset) {
          const image = document.createElement('img');
          image.className = 'poster-background-preview';
          image.src = asset.url;
          image.alt = '';
          image.draggable = false;
          button.appendChild(image);
        } else {
          const preview = document.createElement('span');
          preview.className = `poster-background-preview ${previewClass}`;
          preview.setAttribute('aria-hidden', 'true');
          if (value === 'custom') {
            preview.classList.add('poster-background-custom');
            preview.textContent = '+';
          }
          button.appendChild(preview);
        }
        return button;
      }

      function renderBackgroundPicker(container, selectedValue, includeCustomOption = false) {
        const options = BUILTIN_BACKGROUNDS.map(background =>
          createBackgroundOption(background.value, background.label, background.previewClass)
        );
        backgroundAssets.forEach(asset => {
          options.push(createBackgroundOption(asset.value, `Arrière-plan ${asset.fileName}`, '', asset));
        });
        if (includeCustomOption) {
          options.push(createBackgroundOption('custom', 'Importer une image', ''));
        }

        const selected = normalizedBackgroundValue(selectedValue);
        options.forEach(button => {
          const isSelected = button.dataset.backgroundTheme === selected;
          button.classList.toggle('is-selected', isSelected);
          button.setAttribute('aria-pressed', String(isSelected));
        });
        container.replaceChildren(...options);
      }

      function renderBackgroundPickers() {
        const event = getSelectedEvent();
        const selectedEventBackground = event && typeof event.posterBackground === 'string'
          ? event.posterBackground
          : state.settings.poster.theme;
        renderBackgroundPicker(el.posterBackgroundPicker, selectedEventBackground);
        renderBackgroundPicker(el.eventBackgroundPicker, el.inputEventBackground.value || selectedEventBackground, true);
      }

      function applyPosterPrefs() {
        const p = state.settings.poster;
        if (typeof p.fontScale !== 'number') p.fontScale = 100;
        if (typeof p.blinkOnWarning !== 'boolean') p.blinkOnWarning = true;

        el.posterView.setAttribute('data-poster-font', p.font);
        const evt = getSelectedEvent();
        const eventBackground = evt && evt.posterBackground;
        if (eventBackground && eventBackground.kind === 'image') {
          el.posterView.setAttribute('data-poster-theme', 'night');
          el.posterView.style.backgroundImage = `linear-gradient(rgba(2, 6, 23, 0.52), rgba(2, 6, 23, 0.52)), url("${eventBackground.dataUrl}")`;
          el.posterView.style.backgroundSize = 'cover';
          el.posterView.style.backgroundPosition = 'center';
          el.posterView.style.backgroundRepeat = 'no-repeat';
        } else {
          const preset = typeof eventBackground === 'string' ? eventBackground : p.theme;
          const asset = getBackgroundAsset(preset);
          if (asset) {
            el.posterView.setAttribute('data-poster-theme', 'night');
            el.posterView.style.backgroundImage = `linear-gradient(rgba(2, 6, 23, 0.52), rgba(2, 6, 23, 0.52)), url("${asset.url}")`;
            el.posterView.style.backgroundSize = 'cover';
            el.posterView.style.backgroundPosition = 'center';
            el.posterView.style.backgroundRepeat = 'no-repeat';
          } else {
            el.posterView.setAttribute('data-poster-theme', preset);
            el.posterView.style.backgroundImage = '';
            el.posterView.style.backgroundSize = '';
            el.posterView.style.backgroundPosition = '';
            el.posterView.style.backgroundRepeat = '';
          }
        }
        el.posterView.style.setProperty('--poster-font-scale', String(p.fontScale / 100));

        el.posterSelectFont.value = p.font;
        el.posterSelectAnim.value = p.anim;
        el.posterSelectTarget.value = p.animTarget;
        renderBackgroundPicker(
          el.posterBackgroundPicker,
          typeof eventBackground === 'string' ? eventBackground : p.theme
        );
        el.posterRangeFontSize.value = String(p.fontScale);
        el.posterFontSizeValue.textContent = `${p.fontScale}%`;
        el.posterToggleSeconds.checked = p.showSeconds;
        el.posterToggleBlink.checked = p.blinkOnWarning;
        el.posterInputWarningSec.value = state.settings.warningThresholdSec;
        el.posterInputWarningMsg.value = state.settings.transitionMessage;

        el.posterSecBlock.classList.toggle('hidden', !p.showSeconds);
        if (el.posterView.classList.contains('is-active')) {
          requestAnimationFrame(renderPosterClockSeparators);
        }
      }

      function formatRuntimeTime(date) {
        return `${String(date.getHours()).padStart(2, '0')}:${String(date.getMinutes()).padStart(2, '0')}`;
      }

      function renderPosterClockSeparators() {
        const canvas = el.posterClockSeparators;
        const bounds = el.posterCountdownWrap.getBoundingClientRect();
        if (!bounds.width || !bounds.height) return;

        if (!posterClockContext) {
          posterClockContext = canvas.getContext('2d');
          if (!posterClockContext) {
            console.error('Impossible d’initialiser le canvas de l’horloge.');
            return;
          }
        }

        const pixelRatio = window.devicePixelRatio || 1;
        const canvasWidth = Math.round(bounds.width * pixelRatio);
        const canvasHeight = Math.round(bounds.height * pixelRatio);
        if (canvas.width !== canvasWidth || canvas.height !== canvasHeight) {
          canvas.width = canvasWidth;
          canvas.height = canvasHeight;
        }
        posterClockContext.setTransform(pixelRatio, 0, 0, pixelRatio, 0, 0);
        posterClockContext.clearRect(0, 0, bounds.width, bounds.height);
        posterClockContext.textAlign = 'center';
        posterClockContext.textBaseline = 'middle';

        const parts = [
          { block: el.posterDaysBlock, digit: el.posterDays },
          { block: el.posterHoursBlock, digit: el.posterHours },
          { block: el.posterMinutesBlock, digit: el.posterMinutes },
          { block: el.posterSecBlock, digit: el.posterSeconds }
        ].filter(part => !part.block.classList.contains('hidden'));

        for (let index = 1; index < parts.length; index++) {
          const previous = parts[index - 1].digit.getBoundingClientRect();
          const current = parts[index].digit.getBoundingClientRect();
          const digitHeight = Math.max(previous.height, current.height);
          if (Math.abs(previous.top - current.top) > digitHeight * 0.5) continue;

          const style = getComputedStyle(parts[index - 1].digit);
          const fontSize = parseFloat(style.fontSize);
          posterClockContext.font = `${style.fontStyle} ${style.fontWeight} ${fontSize * 0.6}px ${style.fontFamily}`;
          posterClockContext.fillStyle = style.color;
          posterClockContext.globalAlpha = 0.45;
          const x = (previous.right + current.left) / 2 - bounds.left;
          const y = (previous.top + previous.bottom) / 2 - bounds.top;
          posterClockContext.fillText(':', x, y);
        }
        posterClockContext.globalAlpha = 1;
      }

      function distributeRemainingSteps(evt, fromMs, availableMs) {
        if (!evt.steps?.length) return false;
        const now = new Date(fromMs);
        const remaining = evt.steps.filter(step => stepEndMs(evt, step) >= fromMs);
        if (!remaining.length) return false;
        const locked = remaining.filter(step => step.locked);
        const flexible = remaining.filter(step => !step.locked);
        let availableMinutes = Math.max(0, availableMs / 60000);
        let lockedMinutes = locked.reduce((sum, step) => sum + (Number(step.duration) || 0), 0);
        let flexibleMinutes = availableMinutes - lockedMinutes;
        const minimumMinutes = flexible.reduce((sum, step) => sum + (Number(step.min) || 0), 0);
        if (flexible.length && flexibleMinutes < minimumMinutes) {
          flexible.forEach(step => { step.duration = Number(step.min) || 0; });
          showToast('Minimums incompatibles : la fin prévue est ajustée.');
        } else {
          let pool = flexible.slice();
          let poolAvailable = flexibleMinutes;
          let changed = true;
          while (pool.length && changed) {
            changed = false;
            const ratio = poolAvailable / pool.reduce((sum, step) => sum + (Number(step.duration) || 1), 0);
            const short = pool.filter(step => (Number(step.duration) || 1) * ratio < (Number(step.min) || 0));
            if (short.length) {
              short.forEach(step => {
                const minimum = Number(step.min) || 0;
                step.duration = minimum;
                poolAvailable -= minimum;
              });
              pool = pool.filter(step => !short.includes(step));
              changed = short.length > 0;
            } else {
              pool.forEach(step => { step.duration = (Number(step.duration) || 1) * ratio; });
              pool = [];
            }
          }
        }
        let cursor = new Date(fromMs);
        remaining.forEach(step => {
          const duration = Math.max(1, Number(step.duration) || 1);
          step.startTime = formatRuntimeTime(cursor);
          cursor = new Date(cursor.getTime() + duration * 60000);
          step.endTime = formatRuntimeTime(cursor);
        });
        evt.endTime = formatRuntimeTime(cursor);
        saveState();
        renderAll();
        return true;
      }

      function openCatchupChoice(evt, delayMs) {
        runtimeCatchupPending = { delayMs };
        el.posterCatchupPanel.classList.remove('hidden');
        el.posterCatchupText.textContent = `Retard estimé : ${Math.ceil(delayMs / 60000)} min. Choisissez une solution.`;
      }

      function maybeOpenCatchup(evt, nowMs) {
        if (runtimeCatchupPending) return;
        const endMs = eventEndMs(evt);
        const remaining = evt.steps.filter(step => stepEndMs(evt, step) >= nowMs);
        let remainingMinutes = 0;
        remaining.forEach(step => {
          const stepStart = stepStartMs(evt, step);
          const stepEnd = stepEndMs(evt, step);
          if (nowMs > stepStart && nowMs < stepEnd) {
            remainingMinutes += Math.max(0, stepEnd - nowMs);
          } else if (nowMs <= stepStart) {
            remainingMinutes += (Number(step.duration) || 0) * 60000;
          }
        });
        const delayMs = nowMs + remainingMinutes - endMs;
        if (delayMs > 0) openCatchupChoice(evt, delayMs);
      }

      // Mise à jour temps réel (chaque seconde)
      function tick() {
        const evt = getSelectedEvent();
        if (!evt) return;
        let effectiveNow = runtimeFrozenMs !== null ? runtimeFrozenMs : Date.now() + runtimeOffsetMs;
        if (!runtimeStarted) {
          const plannedStart = eventStartMs(evt);
          effectiveNow = plannedStart - 1;
        }
        const activeStepIndex = (evt.steps || []).findIndex(step =>
          effectiveNow >= stepStartMs(evt, step) &&
          effectiveNow < stepEndMs(evt, step)
        );
        if (evt.mode === 'REGIE' && activeStepIndex >= 0) {
          const activeStep = evt.steps[activeStepIndex];
          const remainingMs = stepEndMs(evt, activeStep) - effectiveNow;
          const nextStep = evt.steps[activeStepIndex + 1];
          if (remainingMs <= 120000 && remainingMs > 0 && nextStep && runtimeNextChoiceShownFor !== activeStep.id) {
            runtimeNextChoiceShownFor = activeStep.id;
            el.posterNextChoice.classList.remove('hidden');
            el.posterNextChoiceText.textContent = `Étape suivante « ${nextStep.title} » : enchaîner en AUTO ou attendre votre GO ?`;
          }
        }
        if (!runtimeHoldStepId) {
          for (let i = 0; i < (evt.steps || []).length - 1; i++) {
            const step = evt.steps[i];
            if (evt.mode === 'REGIE' && step.sequence === 'GO' &&
                effectiveNow >= stepEndMs(evt, step) &&
                effectiveNow < stepStartMs(evt, evt.steps[i + 1]) + 60000) {
              runtimeHoldStepId = step.id;
              runtimeHoldStartedAt = Date.now();
              break;
            }
          }
        }
        const info = computePhase(evt, effectiveNow);
        if (!runtimeStarted) info.phaseLabel = 'En attente du Go';
        const shouldBlink = info.isWarning && (state.settings.poster.blinkOnWarning !== false);
        const pct = Math.max(0, Math.min(100, info.progressPct));

        // Badge global
        if (info.phase === 'before') {
          el.eventStatusBadge.className = 'inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold bg-indigo-50 text-indigo-700 dark:bg-indigo-950/60 dark:text-indigo-300 border border-indigo-100 dark:border-indigo-900/50';
          el.eventStatusBadge.innerHTML = `<span class="w-2 h-2 rounded-full bg-indigo-500 animate-pulse-soft"></span><span>À venir</span>`;
        } else if (info.phase === 'during') {
          el.eventStatusBadge.className = 'inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold bg-emerald-50 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300 border border-emerald-100 dark:border-emerald-900/50';
          el.eventStatusBadge.innerHTML = `<span class="w-2 h-2 rounded-full bg-emerald-500 animate-pulse"></span><span>En cours</span>`;
        } else {
          el.eventStatusBadge.className = 'inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300 border border-slate-200 dark:border-slate-700';
          el.eventStatusBadge.innerHTML = `<span class="w-2 h-2 rounded-full bg-slate-400"></span><span>Terminé</span>`;
        }

        el.countdownPhaseLabel.textContent = info.phaseLabel;
        el.countdownStepRange.textContent = info.stepRange;

        // Bandeau de transition
        el.transitionBanner.classList.toggle('hidden', !info.isWarning);
        el.transitionBannerText.textContent = state.settings.transitionMessage;

        if (info.phase === 'finished') {
          el.countdownGrid.classList.add('hidden');
          el.countdownFinishedBox.classList.remove('hidden');
          el.progressLabel.textContent = 'Programme achevé';
          el.progressPercent.textContent = '100%';
          el.progressBar.style.width = '100%';
          el.nextStepHint.classList.add('hidden');
        } else {
          el.countdownGrid.classList.remove('hidden');
          el.countdownFinishedBox.classList.add('hidden');

          const totalSec = Math.max(0, Math.floor(info.remainingMs / 1000));
          const days = Math.floor(totalSec / 86400);
          const hours = Math.floor((totalSec % 86400) / 3600);
          const minutes = Math.floor((totalSec % 3600) / 60);
          const seconds = totalSec % 60;

          el.cdDays.textContent = String(days).padStart(2, '0');
          el.cdHours.textContent = String(hours).padStart(2, '0');
          el.cdMinutes.textContent = String(minutes).padStart(2, '0');
          el.cdSeconds.textContent = String(seconds).padStart(2, '0');
          if (runtimeHoldStepId && runtimeHoldStartedAt !== null) {
            const holdSec = Math.max(0, Math.floor((Date.now() - runtimeHoldStartedAt) / 1000));
            el.countdownPhaseLabel.textContent = 'GO requis — étape en attente';
            el.cdHours.textContent = `-${String(Math.floor(holdSec / 3600)).padStart(2, '0')}`;
            el.cdMinutes.textContent = String(Math.floor((holdSec % 3600) / 60)).padStart(2, '0');
            el.cdSeconds.textContent = String(holdSec % 60).padStart(2, '0');
            el.countdownGrid.classList.add('text-rose-500');
            if (el.posterView.classList.contains('is-active')) {
              el.posterPhaseMessage.textContent = 'GO requis — étape en attente';
              el.posterStatusText.textContent = 'En attente';
              el.posterHours.textContent = `-${String(Math.floor(holdSec / 3600)).padStart(2, '0')}`;
              updatePosterDigits(el.posterMinutes, String(Math.floor((holdSec % 3600) / 60)).padStart(2, '0'), false, null);
              updatePosterDigits(el.posterSeconds, String(holdSec % 60).padStart(2, '0'), false, null);
              el.posterCountdownWrap.classList.add('text-rose-500');
            }
          } else {
            el.countdownGrid.classList.remove('text-rose-500');
            if (el.posterView.classList.contains('is-active')) el.posterCountdownWrap.classList.remove('text-rose-500');
          }
          const minutesOnly = days === 0 && hours === 0 && !runtimeHoldStepId;
          el.cdDaysCard.classList.toggle('hidden', days === 0 && (info.phase === 'during' || minutesOnly));
          el.cdHoursCard.classList.toggle('hidden', minutesOnly);
          el.countdownGrid.classList.toggle('is-minutes-only', minutesOnly);

          // Effet clignotement sur la montre en vue principale
          el.countdownGrid.classList.toggle('is-urgent-blink', shouldBlink);

          el.progressLabel.textContent = info.activeStep ? `Avancement : ${info.activeStep.title}` : 'Progression';
          el.progressPercent.textContent = `${pct}%`;
          el.progressBar.style.width = `${pct}%`;
          el.progressBar.className = 'h-full rounded-full thermal-progress-fill';
          el.progressBar.style.boxShadow = info.isWarning ? '0 0 18px rgba(239, 68, 68, 0.8)' : 'none';

          if (info.nextStep) {
            el.nextStepHint.classList.remove('hidden');
            el.nextStepHint.textContent = `Ensuite : ${formatStepStartLabel(evt, info.nextStep)} — ${info.nextStep.title}`;
          } else {
            el.nextStepHint.classList.add('hidden');
          }

          // Synchronisation Vue Affiche
          if (el.posterView.classList.contains('is-active')) {
            el.posterEventTitle.textContent = evt.title;
            el.posterPhaseMessage.textContent = info.phaseLabel;
            el.posterStatusText.textContent = info.badge;
            el.posterStatusDot.className = `w-2 h-2 rounded-full ${info.phase === 'during' ? (info.isWarning ? 'bg-amber-400 animate-ping' : 'bg-emerald-400 animate-pulse') : 'bg-indigo-400 animate-pulse-soft'}`;
            el.posterTransitionBanner.classList.toggle('hidden', !info.isWarning);
            el.posterTransitionText.textContent = state.settings.transitionMessage;
            const transitionSecondsRemaining = Math.max(0, Math.ceil(info.remainingMs / 1000));
            el.posterTransitionBanner.dataset.urgency = transitionSecondsRemaining <= 30
              ? 'red'
              : transitionSecondsRemaining <= 60 ? 'mustard' : 'green';
            el.posterTransitionBanner.classList.toggle(
              'is-frantic',
              shouldBlink && info.isWarning && transitionSecondsRemaining <= 30
            );

            el.posterCountdownWrap.classList.remove('hidden');
            el.posterFinishedWrap.classList.add('hidden');
            el.posterCountdownWrap.classList.toggle('is-urgent-blink', shouldBlink);

            const dStr = String(days).padStart(2, '0');
            const hStr = String(hours).padStart(2, '0');
            const mStr = String(minutes).padStart(2, '0');
            const sStr = String(seconds).padStart(2, '0');
            const posterMinutesOnly = days === 0 && hours === 0 && !runtimeHoldStepId;

            el.posterDaysBlock.classList.toggle('hidden', days === 0);
            el.posterHoursBlock.classList.toggle('hidden', posterMinutesOnly);
            el.posterCountdownWrap.classList.toggle('is-minutes-only', posterMinutesOnly);
            el.posterDays.textContent = dStr;
            el.posterHours.textContent = hStr;

            const p = state.settings.poster;
            if (lastPosterValues.minutes !== mStr) {
              updatePosterDigits(
                el.posterMinutes,
                mStr,
                lastPosterValues.minutes !== null && (p.animTarget === 'both' || p.animTarget === 'minutes'),
                p.anim
              );
            }
            if (lastPosterValues.seconds !== sStr) {
              updatePosterDigits(
                el.posterSeconds,
                sStr,
                lastPosterValues.seconds !== null && (p.animTarget === 'both' || p.animTarget === 'seconds'),
                p.anim
              );
            }
            lastPosterValues = { minutes: mStr, seconds: sStr };

            el.posterProgressBar.style.width = `${pct}%`;
            el.posterThermalBar.style.width = `${pct}%`;
            el.posterThermalBar.style.backgroundColor = getThermalColor(100 - pct);
            el.posterThermalBar.style.boxShadow = info.isWarning ? '0 0 22px rgba(239, 68, 68, 0.9)' : 'none';
            el.posterThermalPercent.textContent = `${pct}%`;

            if (info.nextStep) {
              el.posterNextStep.classList.remove('hidden');
              el.posterNextTime.textContent = formatStepStartLabel(evt, info.nextStep);
              el.posterNextTitle.textContent = info.nextStep.title;
            } else {
              el.posterNextStep.classList.add('hidden');
            }
            renderPosterClockSeparators();
          }
        }

        if (info.phase === 'finished') {
          el.countdownGrid.classList.remove('is-urgent-blink');
          el.posterCountdownWrap.classList.remove('is-urgent-blink');
        }

        if (info.phase === 'finished' && el.posterView.classList.contains('is-active')) {
          el.posterEventTitle.textContent = evt.title;
          el.posterPhaseMessage.textContent = '';
          el.posterStatusText.textContent = 'Terminé';
          el.posterTransitionBanner.classList.add('hidden');
          el.posterCountdownWrap.classList.add('hidden');
          el.posterFinishedWrap.classList.remove('hidden');
          el.posterNextStep.classList.add('hidden');
          el.posterProgressBar.style.width = '100%';
          el.posterThermalBar.style.width = '100%';
          el.posterThermalBar.style.backgroundColor = getThermalColor(0);
          el.posterThermalPercent.textContent = '100%';
        }
        if (runtimeStarted && el.posterView.classList.contains('is-active') && evt.mode === 'REGIE') {
          maybeOpenCatchup(evt, effectiveNow);
        }
      }

      function renderAll() {
        renderEventsList();
        renderActiveEventHeader();
        renderTimeline();
        tick();
      }

      // Modale Événement (Créer / Modifier)
      function updateEventBackgroundControls() {
        const custom = el.inputEventBackground.value === 'custom';
        el.eventBackgroundUploadWrap.classList.toggle('hidden', !custom);
        const selected = normalizedBackgroundValue(el.inputEventBackground.value);
        el.eventBackgroundPicker.querySelectorAll('[data-background-theme]').forEach(button => {
          const isSelected = normalizedBackgroundValue(button.dataset.backgroundTheme) === selected;
          button.classList.toggle('is-selected', isSelected);
          button.setAttribute('aria-pressed', String(isSelected));
        });
        if (!custom) {
          el.eventBackgroundPreview.classList.add('hidden');
          el.eventBackgroundPreview.style.backgroundImage = '';
        } else if (pendingEventBackgroundImage) {
          el.eventBackgroundPreview.classList.remove('hidden');
          el.eventBackgroundPreview.style.backgroundImage = `url("${pendingEventBackgroundImage}")`;
        }
      }

      function compressEventBackground(file) {
        return new Promise((resolve, reject) => {
          if (!file || !file.type.startsWith('image/')) {
            reject(new Error('Veuillez sélectionner une image.'));
            return;
          }
          const reader = new FileReader();
          reader.onload = () => {
            const image = new Image();
            image.onload = () => {
              const maxSize = 1600;
              const scale = Math.min(1, maxSize / Math.max(image.width, image.height));
              const canvas = document.createElement('canvas');
              canvas.width = Math.max(1, Math.round(image.width * scale));
              canvas.height = Math.max(1, Math.round(image.height * scale));
              canvas.getContext('2d').drawImage(image, 0, 0, canvas.width, canvas.height);
              resolve(canvas.toDataURL('image/jpeg', 0.82));
            };
            image.onerror = () => reject(new Error('Image illisible.'));
            image.src = reader.result;
          };
          reader.onerror = () => reject(new Error('Lecture de l’image impossible.'));
          reader.readAsDataURL(file);
        });
      }

      function resetPendingStepForm() {
        editingPendingStepId = null;
        el.eventDraftStepId.value = '';
        el.eventDraftStepStart.value = '';
        el.eventDraftStepEnd.value = '';
        el.eventDraftStepDuration.value = '';
        el.eventDraftStepMin.value = '0';
        el.eventDraftStepLocked.checked = false;
        el.eventDraftStepSequence.value = 'AUTO';
        el.eventDraftStepTitle.value = '';
        el.eventDraftStepNote.value = '';
        el.btnEventDraftStepAdd.textContent = "Ajouter l'étape";
      }

      function updateEventDurationDisplay() {
        const duration = intervalMinutes(el.inputEventStart.value, el.inputEventEnd.value);
        if (duration === null || duration < 1) {
          el.eventDurationDisplay.textContent = 'Durée de l’événement : —';
          return;
        }
        const hours = Math.floor(duration / 60);
        const minutes = duration % 60;
        const formattedDuration = [
          hours ? `${hours} h` : '',
          minutes ? `${minutes} min` : ''
        ].filter(Boolean).join(' ');
        el.eventDurationDisplay.textContent = `Durée de l’événement : ${formattedDuration}`;
      }

      function updateEventEndFromPendingSteps() {
        if (!pendingEventSteps.length) return;
        const startMinutes = timeToMinutes(el.inputEventStart.value);
        if (startMinutes === null) return;
        const latestEnd = pendingEventSteps.reduce((latest, step) => {
          const duration = intervalMinutes(el.inputEventStart.value, step.endTime);
          return duration !== null && (latest === null || duration > latest.duration)
            ? { duration, endTime: step.endTime }
            : latest;
        }, null);
        if (latestEnd && latestEnd.duration > 0) {
          el.inputEventEnd.value = latestEnd.endTime;
          updateEventDurationDisplay();
        }
      }

      function updatePendingStepDuration() {
        const duration = intervalMinutes(el.eventDraftStepStart.value, el.eventDraftStepEnd.value);
        el.eventDraftStepDuration.value = duration !== null && duration > 0 ? duration : '';
      }

      function updateStepDuration() {
        const duration = intervalMinutes(el.stepStart.value, el.stepEnd.value);
        el.stepDuration.value = duration !== null && duration > 0 ? duration : '';
      }

      function renderPendingSteps() {
        if (!pendingEventSteps.length) {
          el.eventDraftSteps.innerHTML = '<p class="text-xs text-slate-500 dark:text-slate-400">Aucune étape ajoutée.</p>';
          return;
        }
        el.eventDraftSteps.innerHTML = pendingEventSteps.map((step, index) => `
          <div class="flex items-start gap-3 rounded-xl border border-slate-200 dark:border-slate-700 px-3 py-2.5">
            <span class="mt-0.5 inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-indigo-100 dark:bg-indigo-950 text-indigo-700 dark:text-indigo-300 text-xs font-bold">${index + 1}</span>
            <div class="min-w-0 flex-1">
              <p class="text-sm font-medium text-slate-800 dark:text-slate-100">${escapeHtml(step.title)}</p>
              <p class="text-xs text-slate-500 dark:text-slate-400">${escapeHtml(formatStepTimeRange({
                date: el.inputEventDate.value,
                startTime: el.inputEventStart.value
              }, step))}</p>
              <p class="text-xs text-slate-500 dark:text-slate-400">${escapeHtml(step.duration)} min • min ${escapeHtml(step.min)} • ${step.locked ? 'verrouillée' : 'flexible'} • ${escapeHtml(step.sequence)}</p>
              ${step.note ? `<p class="text-xs text-slate-500 dark:text-slate-400 truncate">${escapeHtml(step.note)}</p>` : ''}
            </div>
            <div class="flex gap-1">
              <button type="button" data-draft-step-action="edit" data-draft-step-id="${escapeHtml(step.id)}" class="px-2 py-1 rounded-lg text-xs text-indigo-600 hover:bg-indigo-50 dark:hover:bg-indigo-950">Modifier</button>
              <button type="button" data-draft-step-action="delete" data-draft-step-id="${escapeHtml(step.id)}" class="px-2 py-1 rounded-lg text-xs text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950">Supprimer</button>
            </div>
          </div>
        `).join('');
      }

      function savePendingStep() {
        const startTime = el.eventDraftStepStart.value;
        const endTime = el.eventDraftStepEnd.value;
        const title = el.eventDraftStepTitle.value.trim();
        const note = el.eventDraftStepNote.value.trim();
        const scheduledDuration = intervalMinutes(startTime, endTime);
        const duration = parseInt(el.eventDraftStepDuration.value, 10) || scheduledDuration;
        const min = parseInt(el.eventDraftStepMin.value, 10);
        if (!startTime || !endTime || scheduledDuration === null || scheduledDuration < 1 || !title || !duration || duration < 1) {
          showToast('Vérifiez les horaires et renseignez le titre de l’étape.');
          return;
        }
        if (!Number.isFinite(min) || min < 0 || min > duration) {
          showToast('Le minimum doit être compris entre 0 et la durée.');
          return;
        }
        const stepData = {
          startTime,
          endTime,
          title,
          note,
          duration,
          min,
          locked: el.eventDraftStepLocked.checked,
          sequence: el.eventDraftStepSequence.value === 'GO' ? 'GO' : 'AUTO'
        };
        if (editingPendingStepId) {
          const step = pendingEventSteps.find(item => item.id === editingPendingStepId);
          if (step) Object.assign(step, stepData);
        } else {
          pendingEventSteps.push({ id: `draft-${Date.now()}`, ...stepData });
        }
        resetPendingStepForm();
        updateEventEndFromPendingSteps();
        renderPendingSteps();
      }

      function openEventModal(evt = null) {
        if (evt) {
          el.eventModalTitle.textContent = 'Modifier l’événement';
          el.editEventId.value = evt.id;
          el.inputEventTitle.value = evt.title;
          el.inputEventDate.value = evt.date;
          el.inputEventStart.value = evt.startTime;
          el.inputEventEnd.value = evt.endTime;
          el.inputEventLocation.value = evt.location || '';
          el.inputEventDesc.value = evt.description || '';
          el.inputEventMode.value = evt.mode === 'REGIE' ? 'REGIE' : 'AUTO';
          if (evt.posterBackground && evt.posterBackground.kind === 'image') {
            el.inputEventBackground.value = 'custom';
            pendingEventBackgroundImage = evt.posterBackground.dataUrl;
          } else {
            el.inputEventBackground.value = typeof evt.posterBackground === 'string' ? evt.posterBackground : state.settings.poster.theme;
            pendingEventBackgroundImage = null;
          }
          pendingEventSteps = (evt.steps || []).map(step => ({
            ...step,
            duration: Number.isFinite(step.duration) ? step.duration : (intervalMinutes(step.startTime, step.endTime) || 1),
            min: Number.isFinite(step.min) ? step.min : 0,
            locked: Boolean(step.locked),
            sequence: step.sequence === 'GO' ? 'GO' : 'AUTO'
          }));
        } else {
          const today = new Date();
          el.eventModalTitle.textContent = 'Nouvel événement';
          el.editEventId.value = '';
          el.inputEventTitle.value = '';
          el.inputEventDate.value = toDateStr(today);
          el.inputEventStart.value = '09:00';
          el.inputEventEnd.value = '12:00';
          el.inputEventLocation.value = '';
          el.inputEventDesc.value = '';
          el.inputEventMode.value = 'AUTO';
          el.inputEventBackground.value = state.settings.poster.theme || 'night';
          pendingEventBackgroundImage = null;
          pendingEventSteps = [];
        }
        renderBackgroundPicker(el.eventBackgroundPicker, el.inputEventBackground.value, true);
        resetPendingStepForm();
        renderPendingSteps();
        el.inputEventBackgroundImage.value = '';
        updateEventBackgroundControls();
        el.eventModal.classList.remove('hidden');
        el.eventModal.classList.add('flex');
        updateEventDurationDisplay();
        el.inputEventTitle.focus();
      }
      function closeEventModal() {
        el.eventModal.classList.add('hidden');
        el.eventModal.classList.remove('flex');
      }

      // Formulaire étape
      function openStepForm(st = null) {
        const evt = getSelectedEvent();
        if (!evt) return;
        el.stepForm.classList.remove('hidden');
        if (st) {
          el.stepFormTitle.textContent = 'Modifier l’étape';
          el.stepId.value = st.id;
          el.stepStart.value = st.startTime;
          el.stepEnd.value = st.endTime;
          el.stepTitle.value = st.title;
          el.stepNote.value = st.note || '';
          el.stepDuration.value = Number.isFinite(st.duration) ? st.duration : (intervalMinutes(st.startTime, st.endTime) || 1);
          el.stepMin.value = Number.isFinite(st.min) ? st.min : 0;
          el.stepLocked.checked = Boolean(st.locked);
          el.stepSequence.value = st.sequence === 'GO' ? 'GO' : 'AUTO';
        } else {
          el.stepFormTitle.textContent = 'Nouvelle étape';
          el.stepId.value = '';
          const last = evt.steps[evt.steps.length - 1];
          el.stepStart.value = last ? last.endTime : evt.startTime;
          el.stepEnd.value = evt.endTime;
          el.stepTitle.value = '';
          el.stepNote.value = '';
          el.stepDuration.value = '';
          el.stepMin.value = '0';
          el.stepLocked.checked = false;
          el.stepSequence.value = 'AUTO';
          updateStepDuration();
        }
        el.stepTitle.focus();
      }
      function closeStepForm() {
        el.stepForm.classList.add('hidden');
        el.stepForm.reset();
        el.stepId.value = '';
      }

      // Export texte dans le presse-papiers
      function copyProgram() {
        const evt = getSelectedEvent();
        if (!evt) return;
        const lines = [
          `📅 ${evt.title}`,
          `🕒 ${formatEventSchedule(evt)}`,
          evt.location ? `📍 ${evt.location}` : '',
          '',
          '--- CHRONOGRAMME ---'
        ].filter(Boolean);
        (evt.steps || []).forEach(s => {
          lines.push(`${formatStepTimeRange(evt, s)} : ${s.title}`);
          if (s.note) lines.push(`   ${s.note}`);
        });
        const ta = document.createElement('textarea');
        ta.value = lines.join('\n');
        ta.style.position = 'fixed';
        ta.style.opacity = '0';
        document.body.appendChild(ta);
        ta.select();
        try {
          document.execCommand('copy');
          showToast('Chronogramme copié !');
        } catch (e) {
          showToast('Copie impossible.');
        }
        document.body.removeChild(ta);
      }

      // Vue Affiche
      function openPosterView() {
        if (!getSelectedEvent()) {
          showToast('Créez d’abord un événement.');
          return;
        }
        const evt = getSelectedEvent();
        runtimeOffsetMs = 0;
        runtimeFrozenMs = null;
        runtimeStarted = evt.mode !== 'REGIE';
        runtimeHoldStepId = null;
        runtimeHoldStartedAt = null;
        runtimeNextChoiceShownFor = null;
        runtimeCatchupPending = null;
        el.posterNextChoice.classList.add('hidden');
        el.posterCatchupPanel.classList.add('hidden');
        if (el.posterRuntimeMode) el.posterRuntimeMode.value = evt.mode === 'REGIE' ? 'REGIE' : 'AUTO';
        applyPosterPrefs();
        lastPosterValues = { minutes: null, seconds: null };
        el.posterView.classList.add('is-active');
        el.posterView.setAttribute('aria-hidden', 'false');
        document.body.style.overflow = 'hidden';
        tick();
        acquirePosterWakeLock();
      }
      function closePosterView() {
        el.posterView.classList.remove('is-active');
        el.posterView.setAttribute('aria-hidden', 'true');
        document.body.style.overflow = '';
        releasePosterWakeLock();
        if (document.fullscreenElement) document.exitFullscreen().catch(() => {});
      }

      // Écouteurs d'événements
      el.eventsList.addEventListener('click', (e) => {
        const btn = e.target.closest('[data-select-event]');
        if (!btn) return;
        state.selectedEventId = btn.getAttribute('data-select-event');
        saveState();
        closeStepForm();
        renderAll();
      });

      el.btnAddEvent.addEventListener('click', () => openEventModal(null));
      el.btnAddEventEmpty.addEventListener('click', () => openEventModal(null));
      el.btnEditEvent.addEventListener('click', () => {
        const evt = getSelectedEvent();
        if (evt) openEventModal(evt);
      });
      el.btnDeleteEvent.addEventListener('click', () => {
        const evt = getSelectedEvent();
        if (!evt) return;
        openConfirm('Supprimer cet événement ?', `« ${evt.title} » et son chronogramme seront supprimés définitivement.`, () => {
          state.events = state.events.filter(x => x.id !== evt.id);
          state.selectedEventId = state.events[0] ? state.events[0].id : null;
          saveState();
          renderAll();
          showToast('Événement supprimé.');
        });
      });

      el.btnCloseModal.addEventListener('click', closeEventModal);
      el.btnCancelModal.addEventListener('click', closeEventModal);
      el.eventModal.addEventListener('click', (e) => { if (e.target === el.eventModal) closeEventModal(); });
      el.eventBackgroundPicker.addEventListener('click', (e) => {
        const button = e.target.closest('[data-background-theme]');
        if (!button) return;
        el.inputEventBackground.value = button.dataset.backgroundTheme;
        if (el.inputEventBackground.value !== 'custom') {
          pendingEventBackgroundImage = null;
          el.inputEventBackgroundImage.value = '';
        }
        updateEventBackgroundControls();
      });
      el.inputEventStart.addEventListener('input', () => {
        updateEventEndFromPendingSteps();
        updateEventDurationDisplay();
      });
      el.inputEventEnd.addEventListener('input', updateEventDurationDisplay);
      el.eventDraftStepStart.addEventListener('input', updatePendingStepDuration);
      el.eventDraftStepStart.addEventListener('change', updatePendingStepDuration);
      el.eventDraftStepEnd.addEventListener('input', updatePendingStepDuration);
      el.eventDraftStepEnd.addEventListener('change', updatePendingStepDuration);
      el.stepStart.addEventListener('input', updateStepDuration);
      el.stepStart.addEventListener('change', updateStepDuration);
      el.stepEnd.addEventListener('input', updateStepDuration);
      el.stepEnd.addEventListener('change', updateStepDuration);
      el.inputEventBackgroundImage.addEventListener('change', async (e) => {
        try {
          pendingEventBackgroundImage = await compressEventBackground(e.target.files[0]);
          updateEventBackgroundControls();
        } catch (err) {
          pendingEventBackgroundImage = null;
          updateEventBackgroundControls();
          showToast(err.message);
        }
      });
      el.btnEventDraftStepAdd.addEventListener('click', savePendingStep);
      el.eventDraftSteps.addEventListener('click', (e) => {
        const button = e.target.closest('[data-draft-step-action]');
        if (!button) return;
        const id = button.getAttribute('data-draft-step-id');
        const action = button.getAttribute('data-draft-step-action');
        if (action === 'delete') {
          pendingEventSteps = pendingEventSteps.filter(step => step.id !== id);
          if (editingPendingStepId === id) resetPendingStepForm();
          updateEventEndFromPendingSteps();
          renderPendingSteps();
        } else if (action === 'edit') {
          const step = pendingEventSteps.find(item => item.id === id);
          if (!step) return;
          editingPendingStepId = id;
          el.eventDraftStepId.value = id;
          el.eventDraftStepStart.value = step.startTime;
          el.eventDraftStepEnd.value = step.endTime;
          el.eventDraftStepDuration.value = step.duration;
          el.eventDraftStepMin.value = step.min || 0;
          el.eventDraftStepLocked.checked = Boolean(step.locked);
          el.eventDraftStepSequence.value = step.sequence === 'GO' ? 'GO' : 'AUTO';
          el.eventDraftStepTitle.value = step.title;
          el.eventDraftStepNote.value = step.note || '';
          el.btnEventDraftStepAdd.textContent = "Modifier l'étape";
          el.eventDraftStepTitle.focus();
        }
      });

      el.eventForm.addEventListener('submit', (e) => {
        e.preventDefault();
        const id = el.editEventId.value;
        const backgroundChoice = el.inputEventBackground.value;
        if (backgroundChoice === 'custom' && !pendingEventBackgroundImage) {
          showToast('Sélectionnez une image pour le fond.');
          return;
        }
        const eventDuration = intervalMinutes(el.inputEventStart.value, el.inputEventEnd.value);
        if (eventDuration === null || eventDuration < 1) {
          showToast('Les heures de début et de fin sont invalides.');
          return;
        }
        if (pendingEventSteps.length === 0) {
          showToast('Ajoutez au moins une étape.');
          return;
        }
        const data = {
          title: el.inputEventTitle.value.trim(),
          date: el.inputEventDate.value,
          startTime: el.inputEventStart.value,
          endTime: el.inputEventEnd.value,
          location: el.inputEventLocation.value.trim(),
          description: el.inputEventDesc.value.trim(),
          mode: el.inputEventMode.value === 'REGIE' ? 'REGIE' : 'AUTO',
          posterBackground: backgroundChoice === 'custom'
            ? { kind: 'image', dataUrl: pendingEventBackgroundImage }
            : backgroundChoice,
          steps: pendingEventSteps.map(step => ({ ...step }))
        };
        if (id) {
          const idx = state.events.findIndex(x => x.id === id);
          if (idx !== -1) state.events[idx] = { ...state.events[idx], ...data };
          showToast('Événement mis à jour.');
        } else {
          const newEvt = { id: `evt-${Date.now()}`, ...data };
          state.events.unshift(newEvt);
          state.selectedEventId = newEvt.id;
          showToast('Nouvel événement ajouté.');
        }
        saveState();
        closeEventModal();
        renderAll();
      });

      el.btnToggleStepForm.addEventListener('click', () => {
        if (el.stepForm.classList.contains('hidden')) openStepForm(null);
        else closeStepForm();
      });
      el.btnCancelStep.addEventListener('click', closeStepForm);

      el.stepForm.addEventListener('submit', (e) => {
        e.preventDefault();
        const evt = getSelectedEvent();
        if (!evt) return;
        const sid = el.stepId.value;
        const scheduledDuration = intervalMinutes(el.stepStart.value, el.stepEnd.value);
        const duration = parseInt(el.stepDuration.value, 10) || scheduledDuration;
        const min = parseInt(el.stepMin.value, 10);
        if (scheduledDuration === null || scheduledDuration < 1 || !duration || duration < 1 ||
            !Number.isFinite(min) || min < 0 || min > duration) {
          showToast('Vérifiez la durée et le minimum de l’étape.');
          return;
        }
        const newStep = {
          id: sid || `st-${Date.now()}`,
          startTime: el.stepStart.value,
          endTime: el.stepEnd.value,
          title: el.stepTitle.value.trim(),
          note: el.stepNote.value.trim(),
          duration,
          min,
          locked: el.stepLocked.checked,
          sequence: el.stepSequence.value === 'GO' ? 'GO' : 'AUTO'
        };
        if (sid) {
          const idx = evt.steps.findIndex(s => s.id === sid);
          if (idx !== -1) evt.steps[idx] = newStep;
          showToast('Étape modifiée.');
        } else {
          evt.steps.push(newStep);
          showToast('Étape ajoutée.');
        }
        saveState();
        closeStepForm();
        renderAll();
      });

      el.timelineContainer.addEventListener('click', (e) => {
        const btn = e.target.closest('[data-step-action]');
        if (!btn) return;
        const evt = getSelectedEvent();
        if (!evt) return;
        const action = btn.getAttribute('data-step-action');
        if (action === 'up' || action === 'down') {
          const idx = parseInt(btn.getAttribute('data-idx'), 10);
          const swapIdx = action === 'up' ? idx - 1 : idx + 1;
          if (swapIdx >= 0 && swapIdx < evt.steps.length) {
            [evt.steps[idx], evt.steps[swapIdx]] = [evt.steps[swapIdx], evt.steps[idx]];
            saveState();
            renderTimeline();
          }
        } else if (action === 'edit') {
          const st = evt.steps.find(s => s.id === btn.getAttribute('data-id'));
          if (st) openStepForm(st);
        } else if (action === 'delete') {
          evt.steps = evt.steps.filter(s => s.id !== btn.getAttribute('data-id'));
          saveState();
          renderAll();
          showToast('Étape supprimée.');
        }
      });

      el.btnTheme.addEventListener('click', toggleTheme);
      el.btnCopy.addEventListener('click', copyProgram);
      el.btnOpenPoster.addEventListener('click', openPosterView);
      el.btnClosePoster.addEventListener('click', closePosterView);
      el.btnPosterGear.addEventListener('click', () => el.posterControlsPanel.classList.toggle('is-hidden'));
      el.btnPosterFullscreen.addEventListener('click', () => {
        if (!document.fullscreenElement) el.posterView.requestFullscreen?.().catch(() => {});
        else document.exitFullscreen?.().catch(() => {});
      });
      el.posterRuntimeMode.addEventListener('change', (e) => {
        const evt = getSelectedEvent();
        if (!evt) return;
        evt.mode = e.target.value === 'REGIE' ? 'REGIE' : 'AUTO';
        saveState();
        runtimeOffsetMs = 0;
        runtimeFrozenMs = null;
        runtimeStarted = evt.mode !== 'REGIE';
        runtimeHoldStepId = null;
        runtimeHoldStartedAt = null;
        runtimeNextChoiceShownFor = null;
        tick();
      });
      el.btnPosterGo.addEventListener('click', () => {
        const evt = getSelectedEvent();
        if (!evt) return;
        if (runtimeHoldStepId) {
          const index = evt.steps.findIndex(step => step.id === runtimeHoldStepId);
          const next = evt.steps[index + 1];
          runtimeHoldStepId = null;
          runtimeHoldStartedAt = null;
          if (next) {
            const nextStart = stepStartMs(evt, next);
            if (runtimeFrozenMs !== null) runtimeFrozenMs = nextStart;
            else runtimeOffsetMs = nextStart - Date.now();
          }
          tick();
          maybeOpenCatchup(evt, runtimeFrozenMs !== null ? runtimeFrozenMs : Date.now() + runtimeOffsetMs);
          return;
        }
        if (!runtimeStarted) {
          const plannedStart = eventStartMs(evt);
          const now = Date.now();
          runtimeOffsetMs = now < plannedStart ? plannedStart - now : 0;
          const lateness = now - plannedStart;
          if (lateness > 0) {
            runtimeCatchupPending = { start: true, delayMs: lateness };
            el.posterCatchupPanel.classList.remove('hidden');
            el.posterCatchupText.textContent = `Démarrage en retard de ${Math.ceil(lateness / 60000)} min. Garder les durées ou répartir ?`;
          }
          runtimeStarted = true;
        }
        runtimeFrozenMs = null;
        tick();
      });
      el.btnPosterNextAuto.addEventListener('click', () => {
        const evt = getSelectedEvent();
        if (!evt) return;
        const current = evt.steps.find(step => step.id === runtimeNextChoiceShownFor);
        const index = current ? evt.steps.indexOf(current) : -1;
        if (index >= 0 && evt.steps[index + 1]) evt.steps[index + 1].sequence = 'AUTO';
        el.posterNextChoice.classList.add('hidden');
        saveState();
      });
      el.btnPosterNextGo.addEventListener('click', () => {
        const evt = getSelectedEvent();
        if (!evt) return;
        const current = evt.steps.find(step => step.id === runtimeNextChoiceShownFor);
        const index = current ? evt.steps.indexOf(current) : -1;
        if (index >= 0 && evt.steps[index + 1]) evt.steps[index + 1].sequence = 'GO';
        el.posterNextChoice.classList.add('hidden');
        saveState();
      });
      el.btnPosterPause.addEventListener('click', () => {
        if (runtimeFrozenMs === null) {
          runtimeFrozenMs = Date.now() + runtimeOffsetMs;
          el.btnPosterPause.textContent = 'Reprendre';
        } else {
          runtimeOffsetMs = runtimeFrozenMs - Date.now();
          runtimeFrozenMs = null;
          el.btnPosterPause.textContent = 'Pause';
        }
        tick();
      });
      el.btnPosterPlus1.addEventListener('click', () => {
        if (runtimeFrozenMs !== null) runtimeFrozenMs += 60 * 1000;
        else runtimeOffsetMs += 60 * 1000;
        tick();
      });
      el.btnPosterPlus5.addEventListener('click', () => {
        if (runtimeFrozenMs !== null) runtimeFrozenMs += 5 * 60 * 1000;
        else runtimeOffsetMs += 5 * 60 * 1000;
        tick();
      });
      el.btnPosterPass.addEventListener('click', () => {
        const evt = getSelectedEvent();
        if (!evt || !evt.steps?.length) return;
        const now = runtimeFrozenMs !== null ? runtimeFrozenMs : Date.now() + runtimeOffsetMs;
        const activeIndex = evt.steps.findIndex(step => {
          const start = stepStartMs(evt, step);
          const end = stepEndMs(evt, step);
          return now >= start && now < end;
        });
        const step = activeIndex >= 0 ? evt.steps[activeIndex] : evt.steps[0];
        const stepEnd = stepEndMs(evt, step);
        const delta = stepEnd - (runtimeFrozenMs !== null ? runtimeFrozenMs : Date.now() + runtimeOffsetMs);
        if (runtimeFrozenMs !== null) runtimeFrozenMs += delta;
        else runtimeOffsetMs += delta;
        tick();
      });
      el.btnCatchupOne.addEventListener('click', () => {
        const evt = getSelectedEvent();
        if (!evt) return;
        const nowMs = runtimeFrozenMs !== null ? runtimeFrozenMs : Date.now() + runtimeOffsetMs;
        const remaining = evt.steps.filter(step => stepEndMs(evt, step) >= nowMs);
        const delayMs = runtimeCatchupPending?.delayMs || 0;
        const target = remaining.find(step => !step.locked) || remaining[0];
        if (target) {
          const reductionMin = Math.max(0, (Number(target.duration) || 0) - (Number(target.min) || 0));
          const reductionMs = Math.min(delayMs, reductionMin * 60000);
          target.duration = Math.max(Number(target.min) || 0, (Number(target.duration) || 0) - reductionMs / 60000);
          const reliquat = delayMs - reductionMs;
          saveState();
          renderAll();
          showToast(reliquat > 0 ? `Reliquat à traiter : ${Math.ceil(reliquat / 60000)} min.` : 'Retard absorbé sur une étape.');
        }
        runtimeCatchupPending = null;
        el.posterCatchupPanel.classList.add('hidden');
        tick();
      });
      el.btnCatchupDistribute.addEventListener('click', () => {
        const evt = getSelectedEvent();
        if (!evt) return;
        const nowMs = runtimeFrozenMs !== null ? runtimeFrozenMs : Date.now() + runtimeOffsetMs;
        const plannedEnd = eventEndMs(evt);
        if (runtimeCatchupPending?.start) distributeRemainingSteps(evt, nowMs, plannedEnd - nowMs);
        else distributeRemainingSteps(evt, nowMs, plannedEnd - nowMs);
        runtimeCatchupPending = null;
        el.posterCatchupPanel.classList.add('hidden');
        tick();
      });
      el.btnCatchupDelay.addEventListener('click', () => {
        const evt = getSelectedEvent();
        if (!evt) return;
        const delayMs = runtimeCatchupPending?.delayMs || 0;
        const endMs = eventEndMs(evt);
        const delayedEnd = new Date(endMs + delayMs);
        evt.endTime = formatRuntimeTime(delayedEnd);
        saveState();
        renderAll();
        runtimeCatchupPending = null;
        el.posterCatchupPanel.classList.add('hidden');
        showToast(`Nouvelle heure de fin : ${evt.endTime}.`);
        tick();
      });
      el.btnCatchupIgnore.addEventListener('click', () => {
        runtimeCatchupPending = null;
        el.posterCatchupPanel.classList.add('hidden');
        tick();
      });

      el.posterSelectFont.addEventListener('change', (e) => { state.settings.poster.font = e.target.value; saveState(); applyPosterPrefs(); });
      el.posterSelectAnim.addEventListener('change', (e) => { state.settings.poster.anim = e.target.value; saveState(); });
      el.posterSelectTarget.addEventListener('change', (e) => { state.settings.poster.animTarget = e.target.value; saveState(); });
      el.posterBackgroundPicker.addEventListener('click', (e) => {
        const button = e.target.closest('[data-background-theme]');
        if (!button) return;
        const theme = button.dataset.backgroundTheme;
        state.settings.poster.theme = theme;
        const evt = getSelectedEvent();
        if (evt) evt.posterBackground = theme;
        saveState();
        applyPosterPrefs();
      });
      el.posterRangeFontSize.addEventListener('input', (e) => { state.settings.poster.fontScale = parseInt(e.target.value, 10) || 100; saveState(); applyPosterPrefs(); });
      el.btnFontDec.addEventListener('click', () => { state.settings.poster.fontScale = Math.max(60, (state.settings.poster.fontScale || 100) - 10); saveState(); applyPosterPrefs(); });
      el.btnFontInc.addEventListener('click', () => { state.settings.poster.fontScale = Math.min(200, (state.settings.poster.fontScale || 100) + 10); saveState(); applyPosterPrefs(); });
      el.posterToggleSeconds.addEventListener('change', (e) => { state.settings.poster.showSeconds = e.target.checked; saveState(); applyPosterPrefs(); });
      el.posterToggleBlink.addEventListener('change', (e) => { state.settings.poster.blinkOnWarning = e.target.checked; saveState(); tick(); });
      el.posterInputWarningSec.addEventListener('input', (e) => { state.settings.warningThresholdSec = Math.max(10, parseInt(e.target.value || '120', 10)); saveState(); tick(); });
      el.posterInputWarningMsg.addEventListener('input', (e) => { state.settings.transitionMessage = e.target.value || 'La prochaine étape va bientôt commencer, merci de conclure'; saveState(); tick(); });

      document.addEventListener('keydown', (e) => {
        if (!el.posterView.classList.contains('is-active')) return;
        if (e.key === 'Escape') closePosterView();
        else if (e.key === 'h' || e.key === 'H') el.posterControlsPanel.classList.toggle('is-hidden');
      });
      window.addEventListener('resize', () => {
        if (el.posterView.classList.contains('is-active')) renderPosterClockSeparators();
      });

      document.addEventListener('visibilitychange', () => {
        tick();
        renderEventsList();
        renderTimeline();
        if (document.visibilityState === 'visible' && el.posterView.classList.contains('is-active')) {
          acquirePosterWakeLock();
        }
      });

      window.addEventListener('pageshow', () => {
        tick();
        if (document.visibilityState === 'visible' && el.posterView.classList.contains('is-active')) {
          acquirePosterWakeLock();
        }
      });

      el.btnResetApp.addEventListener('click', () => {
        openConfirm('Réinitialiser les données de démo ?', 'Tous les événements actuels seront remplacés par les 2 exemples de démonstration.', () => {
          state = getDefaultState();
          saveState();
          renderAll();
          showToast('Données de démo restaurées.');
        });
      });
      el.btnConfirmCancel.addEventListener('click', closeConfirm);
      el.btnConfirmOk.addEventListener('click', () => {
        if (typeof confirmCallback === 'function') confirmCallback();
        closeConfirm();
      });

      // Démarrage
      initTheme();
      renderBackgroundPickers();
      renderAll();
      setInterval(() => {
        tick();
        renderEventsList();
        renderTimeline();
      }, 1000);

      if ('serviceWorker' in navigator) {
        window.addEventListener('load', () => {
          navigator.serviceWorker.register('./sw.js').catch((err) => {
            console.warn('Enregistrement du service worker impossible:', err);
          });
        });
      }
    })();
