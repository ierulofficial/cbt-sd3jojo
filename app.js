    /**
     * ADAPTER / POLYFILL google.script.run -> JSON REST API (fetch POST)
     * Menerjemahkan seluruh pemanggilan google.script.run.namaFungsi(...).withSuccessHandler(...).withFailureHandler(...)
     * ke endpoint Web App Google Apps Script tanpa memicu CORS preflight.
     */
    (function initGasFetchAdapter() {
      const GAS_API_URL = "https://script.google.com/macros/s/AKfycbyBaJCziFp3soU9Otk3RPyey2qYiNaq7Rpu_V5rc-PEzV-q--5HuQloEn1admgdOdkX/exec";

      function createRunner(state) {
        return new Proxy(function () {}, {
          get(_target, prop) {
            if (prop === 'withSuccessHandler') {
              return function (fn) {
                return createRunner(Object.assign({}, state, { onSuccess: fn }));
              };
            }
            if (prop === 'withFailureHandler') {
              return function (fn) {
                return createRunner(Object.assign({}, state, { onFailure: fn }));
              };
            }
            if (prop === 'withUserObject') {
              return function (obj) {
                return createRunner(Object.assign({}, state, { userObject: obj }));
              };
            }
            if (typeof prop === 'symbol' || prop === 'then') {
              return undefined;
            }

            return function (...args) {
              const actionName = String(prop);

              if (!GAS_API_URL || GAS_API_URL.indexOf('TEMPEL_URL_EXEC_GAS') !== -1) {
                const cfgErr = new Error('GAS_API_URL belum dikonfigurasi pada index.html. Tempelkan URL /exec Web App Google Apps Script Anda.');
                if (typeof state.onFailure === 'function') {
                  state.onFailure(cfgErr, state.userObject);
                } else {
                  console.error(cfgErr.message);
                }
                return;
              }

              fetch(GAS_API_URL, {
                method: 'POST',
                redirect: 'follow',
                headers: {
                  'Content-Type': 'text/plain;charset=utf-8'
                },
                body: JSON.stringify({
                  action: actionName,
                  args: args
                })
              })
                .then(async (res) => {
                  const rawText = await res.text();
                  if (!res.ok) {
                    throw new Error('HTTP ' + res.status + ' saat memanggil ' + actionName);
                  }

                  let parsed;
                  try {
                    parsed = JSON.parse(rawText);
                  } catch (parseErr) {
                    throw new Error('Respons server bukan JSON valid. Pastikan Deployment GAS diatur ke "Who has access: Anyone".');
                  }

                  if (parsed && parsed.status === 'success') {
                    if (typeof state.onSuccess === 'function') {
                      state.onSuccess(parsed.data, state.userObject);
                    }
                  } else {
                    const errObj = new Error((parsed && parsed.message) || ('Eksekusi ' + actionName + ' gagal di server.'));
                    if (typeof state.onFailure === 'function') {
                      state.onFailure(errObj, state.userObject);
                    } else {
                      console.error('[GAS API Error - ' + actionName + ']', errObj);
                    }
                  }
                })
                .catch((err) => {
                  const errorObj = err instanceof Error ? err : new Error(String(err));
                  if (typeof state.onFailure === 'function') {
                    state.onFailure(errorObj, state.userObject);
                  } else {
                    console.error('[GAS Fetch Error - ' + actionName + ']', errorObj);
                  }
                });
            };
          }
        });
      }

      window.google = window.google || {};
      window.google.script = window.google.script || {};
      Object.defineProperty(window.google.script, 'run', {
        get() {
          return createRunner({ onSuccess: null, onFailure: null, userObject: undefined });
        },
        configurable: true
      });
    })();
	

    const STORAGE_KEY = 'cbt_sd3jojo_session_v2';
    const PROCTOR_SESSION_KEY = 'cbt_sd3jojo_proctor_v1';
    const BRANDING_STORAGE_KEY = 'cbt_school_branding_v1';
    const DEFAULT_LOGO_URL = 'https://lh3.googleusercontent.com/d/18LaXqcdcU8TtpsSrHqxDppU2rLwb9hMU';
    let isRefreshingApp = false;
    try {
      localStorage.removeItem('cbt_gas_webapp_url_v1');
    } catch (e) {}

    let schoolBranding = {
      namaSekolah: 'SD 3 Jojo',
      alamatSekolah: 'JOJO RT 1 RW 4 • KEC. MEJOBO • KAB. KUDUS',
      logoUrl: DEFAULT_LOGO_URL,
      faviconUrl: ''
    };

    let pendingBrandingUploads = {
      logo: null,
      favicon: null
    };

    function applySchoolBranding(info) {
      if (!info) return;
      const nama = String(info.namaSekolah || info.Nama_Sekolah || schoolBranding.namaSekolah || 'SD 3 Jojo').trim();
      const alamat = info.hasOwnProperty('alamatSekolah')
        ? String(info.alamatSekolah || '').trim()
        : (info.hasOwnProperty('Alamat_Sekolah') ? String(info.Alamat_Sekolah || '').trim() : schoolBranding.alamatSekolah);
      const logo = String(info.logoUrl || info.Logo_URL || schoolBranding.logoUrl || DEFAULT_LOGO_URL).trim() || DEFAULT_LOGO_URL;
      const fav = info.hasOwnProperty('faviconUrl')
        ? String(info.faviconUrl || '').trim()
        : (info.hasOwnProperty('Favicon_URL') ? String(info.Favicon_URL || '').trim() : schoolBranding.faviconUrl);

      schoolBranding = {
        namaSekolah: nama,
        alamatSekolah: alamat,
        logoUrl: logo,
        faviconUrl: fav
      };

      try {
        localStorage.setItem(BRANDING_STORAGE_KEY, JSON.stringify(schoolBranding));
      } catch (e) {}

      const judulUjianAktif = info.judulUjian || info.Judul_Ujian || 'CBT Asesmen';
      document.title = judulUjianAktif + ' — ' + nama;

      const favEl = document.getElementById('appFavicon');
      if (favEl) favEl.href = fav || logo || DEFAULT_LOGO_URL;

      const hudLogo = document.getElementById('hudLogoImg');
      if (hudLogo) {
        hudLogo.src = logo;
        hudLogo.alt = 'Logo ' + nama;
      }
      const hudSchool = document.getElementById('hudSchoolName');
      if (hudSchool) hudSchool.textContent = nama.toUpperCase();

      const bannerLogo = document.getElementById('bannerLogoImg');
      if (bannerLogo) {
        bannerLogo.src = logo;
        bannerLogo.alt = 'Logo ' + nama;
      }
      const bannerName = document.getElementById('bannerSchoolName');
      if (bannerName) bannerName.textContent = nama.toUpperCase();

      const bannerAddr = document.getElementById('bannerSchoolAddress');
      if (bannerAddr) {
        bannerAddr.textContent = alamat;
        bannerAddr.style.display = alamat ? 'block' : 'none';
      }

      const pendingName = document.getElementById('pendingSchoolName');
      if (pendingName) pendingName.textContent = nama;

      const doneName = document.getElementById('doneSchoolName');
      if (doneName) doneName.textContent = nama;

      const footerIdentity = document.getElementById('footerSchoolIdentity');
      if (footerIdentity) {
        footerIdentity.textContent = alamat ? (nama + ' (' + alamat + ')') : nama;
      }
    }

    function muatBrandingLokal() {
      try {
        const raw = localStorage.getItem(BRANDING_STORAGE_KEY);
        if (raw) applySchoolBranding(JSON.parse(raw));
      } catch (e) {}
    }

    let appState = {
      phase: 'LOGIN', // LOGIN | CONFIRM | IN_PROGRESS | PENDING_SUBMIT | DONE | PROCTOR
      student: null,
      exam: null,
      answers: {},
      flags: {},
      jodohShuffled: {},
      currentIndex: 0,
      totalDetik: 5400,
      sisaDetik: 5400,
      pindahTab: 0,
      hasRecoveredDraft: false
    };

    let proctorState = {
      proctor: null,
      activeTab: 'monitor',
      selectedMapel: '',
      selectedLjmAbsen: '',
      showLjmScoreAndNotes: true,
      showLjmKey: true,
      detailKoreksiRowIndex: 0,
      data: null,
      parsedBatch: []
    };

    // Variabel global matriks Rekapitulasi Nilai Olahan (siap digunakan oleh modul Taraf Serap)
    let rekapNilaiOlahan = null;
    window.rekapNilaiOlahan = null;

    let previewState = {
      isOpen: false,
      mode: 'single', // 'single' | 'all'
      mapel: '',
      soalList: [],
      currentIndex: 0,
      answers: {},
      flags: {},
      jodohShuffled: {},
      aiResults: {},
      showKey: false
    };

    let timerInterval = null;
    let cloudSyncInterval = null;
    let offlineRetryInterval = null;
    let cloudDebounceTimer = null;
    let tokenCountdownInterval = null;
    let liveClockInterval = null;
    let proctorAutoRefreshInterval = null;
    let isProctorRefreshing = false;
    let serverClockOffsetMs = 0;
    let tokenAutoRotating = false;
    let jadwalHariIniList = [];
    let lastTickerSignature = '';

    // =========================================================
    // INISIALISASI & PEMULIHAN SESI OTOMATIS (LOCAL-FIRST)
    // =========================================================
    window.addEventListener('DOMContentLoaded', () => {
      muatBrandingLokal();
      updateOnlineBadge();
      initHardwareAndNetworkTelemetry();
      mulaiJamHeaderDanTicker();
      setupFullscreenListeners();
      window.addEventListener('online', () => {
        updateOnlineBadge();
        updateNetworkTelemetry();
        if (appState.phase === 'PENDING_SUBMIT') {
          prosesKirimKeServer(false);
        } else if (appState.phase === 'IN_PROGRESS') {
          kirimDraftCloud();
        }
      });
      window.addEventListener('offline', () => {
        updateOnlineBadge();
        updateNetworkTelemetry();
      });

      document.addEventListener('visibilitychange', () => {
        if (isRefreshingApp) return;
        if (document.hidden && appState.phase === 'IN_PROGRESS') {
          appState.pindahTab = (appState.pindahTab || 0) + 1;
          simpanLokal();
          bukaModalKeluarPaksa('visibility');
        }
      });

      // Cek apakah sesi Proktor sedang aktif di tab browser ini
      try {
        const savedProctor = sessionStorage.getItem(PROCTOR_SESSION_KEY);
        if (savedProctor) {
          const parsedP = JSON.parse(savedProctor);
          if (parsedP && parsedP.username) {
            proctorState.proctor = parsedP;
            masukKeDashboardProktor();
            return;
          }
        }
      } catch (e) {}

      const saved = muatLokal();
      if (saved && saved.student && saved.exam &&
          (saved.phase === 'CONFIRM' || saved.phase === 'IN_PROGRESS' || saved.phase === 'PENDING_SUBMIT')) {
        appState = Object.assign(appState, saved);
        if (appState.student.isABK) {
          document.body.classList.add('abk-mode');
        }
        if (appState.phase === 'IN_PROGRESS') {
          needsFullscreenResumeOverlay = true;
        }
        pulihkanTampilanAktif();
      } else {
        muatDataAwalLogin();
      }
    });

    function simpanLokal() {
      try {
        localStorage.setItem(STORAGE_KEY, JSON.stringify(appState));
      } catch (e) {}
    }

    function muatLokal() {
      try {
        const raw = localStorage.getItem(STORAGE_KEY);
        return raw ? JSON.parse(raw) : null;
      } catch (e) {
        return null;
      }
    }

    function bersihkanLokal() {
      try {
        localStorage.removeItem(STORAGE_KEY);
      } catch (e) {}
    }

    function updateOnlineBadge() {
      const badge = document.getElementById('syncBadge');
      if (!badge) return;
      if (navigator.onLine) {
        badge.className = 'badge badge-online';
        badge.textContent = '● Tersimpan Lokal & Cloud';
      } else {
        badge.className = 'badge badge-offline';
        badge.textContent = '● Offline (Tersimpan Aman di Perangkat)';
      }
    }

    function setScreen(screenId) {
      document.querySelectorAll('.screen').forEach(el => el.classList.remove('active'));
      const target = document.getElementById(screenId);
      if (target) target.classList.add('active');

      const mainWrap = document.querySelector('.main-wrap');
      if (mainWrap) {
        mainWrap.classList.toggle('proctor-mode-active', screenId === 'screenProctor');
      }

      const isParticipantActive = ['CONFIRM', 'IN_PROGRESS', 'PENDING_SUBMIT'].includes(appState.phase);
      const isStudentExam = appState.phase === 'IN_PROGRESS';
      const btnExit = document.getElementById('btnForceExit');
      const timerPill = document.getElementById('timerPill');
      const btnProctor = document.getElementById('btnProctorLogin');
      const btnRefresh = document.getElementById('btnHeaderRefresh');

      if (btnExit) btnExit.classList.toggle('visible', isParticipantActive);
      if (timerPill) timerPill.classList.toggle('visible', isStudentExam);
      if (btnProctor) btnProctor.classList.toggle('visible', appState.phase === 'LOGIN');

      if (btnRefresh) {
        const lbl = btnRefresh.querySelector('.btn-refresh-label');
        if (isStudentExam) {
          if (lbl) lbl.textContent = 'Sinkronkan';
          btnRefresh.title = 'Sinkronkan Soal, Jawaban & Waktu Server (Tanpa Keluar Layar Penuh)';
        } else {
          if (lbl) lbl.textContent = 'Muat Ulang';
          btnRefresh.title = 'Muat Ulang Halaman Aplikasi';
        }
      }
    }

    function muatDataAwalLogin() {
      appState.phase = 'LOGIN';
      setScreen('screenLogin');
      document.getElementById('hudExamTitle').textContent = 'Portal Asesmen CBT';

      if (typeof google === 'undefined' || !google.script) {
        document.getElementById('loginJudulUjian').textContent = 'ASESMEN CBT ' + schoolBranding.namaSekolah.toUpperCase();
        document.getElementById('loginKelasFase').textContent = 'Mode Pratinjau Lokal';
        return;
      }

      google.script.run
        .withSuccessHandler(data => {
          applySchoolBranding(data);
          if (data.serverNowMs) {
            serverClockOffsetMs = Number(data.serverNowMs) - Date.now();
          }
          if (Array.isArray(data.jadwalHariIni)) {
            jadwalHariIniList = data.jadwalHariIni;
          }
          updateJamHeaderDanTicker();
          document.getElementById('loginJudulUjian').textContent = data.judulUjian || 'ASESMEN CBT';
          document.getElementById('hudExamTitle').textContent = data.judulUjian || 'Portal Asesmen CBT';

          const taClean = String(data.tahunAjaran || '').replace(/^tahun\s*ajaran\s*/i, '').trim();
          const infoAkademik = [
            data.kelasFase || '',
            taClean ? ('Tahun Ajaran ' + taClean) : ''
          ].filter(Boolean).join(' • ');
          const jadwalTag = data.jadwalAktifInfo ? (' • Jadwal: ' + data.jadwalAktifInfo) : '';
          document.getElementById('loginKelasFase').textContent =
            (infoAkademik ? infoAkademik + ' • ' : '') + 'Waktu: ' + (data.waktuMenit || 90) + ' Menit' + jadwalTag;

          const sel = document.getElementById('inputMapel');
          sel.innerHTML = '';
          if (!data.daftarMapel || data.daftarMapel.length === 0) {
            sel.innerHTML = '<option value="">Belum ada soal aktif di Bank_Soal</option>';
          } else {
            if (data.daftarMapel.length > 1) {
              sel.innerHTML += '<option value="">-- Pilih Mata Pelajaran --</option>';
            }
            data.daftarMapel.forEach(item => {
              const opt = document.createElement('option');
              opt.value = item.mapel;
              opt.textContent = item.mapel + ' (' + item.jumlahSoal + ' Soal)';
              sel.appendChild(opt);
            });
          }

          const grpToken = document.getElementById('groupToken');
          const inpToken = document.getElementById('inputToken');
          if (data.butuhToken) {
            grpToken.style.display = 'block';
            inpToken.required = true;
          } else {
            grpToken.style.display = 'none';
            inpToken.required = false;
          }
        })
        .withFailureHandler(err => {
          bukaDialogCbt({
            type: 'error',
            title: 'Gagal Memuat Data',
            message: 'Tidak dapat terhubung ke server: ' + err.message,
            confirmText: 'Muat Ulang',
            onConfirm: () => muatUlangAplikasiGas(true)
          });
        })
        .getBootData();
    }

    // =========================================================
    // LOGIN & KONFIRMASI PESERTA
    // =========================================================
    const loginRemedialUiState = {
      isModeRemedial: false,
      kktp: 76,
      normalMapelList: [],
      lastCheckedKey: '',
      checking: false,
      stage: 'LOCKED' // 'LOCKED' | 'READY_TO_CHECK' | 'LOADING' | 'SELECT_READY' | 'ALL_PASSED'
    };

    function simpanDaftarMapelNormalDariSelect() {
      const sel = document.getElementById('inputMapel');
      if (!sel) return;
      const list = [];
      Array.from(sel.options).forEach(opt => {
        const val = String(opt.value || '').trim();
        if (val) {
          list.push({ mapel: val, label: String(opt.textContent || val).trim() });
        }
      });
      if (list.length > 0) {
        loginRemedialUiState.normalMapelList = list;
      }
    }

    function setPesanStatusRemedialLogin(type, htmlMsg) {
      const box = document.getElementById('loginMapelInlineHint');
      if (!box) return;
      if (!htmlMsg) {
        box.style.display = 'none';
        box.innerHTML = '';
        return;
      }
      const styles = {
        info: 'background:#eff6ff; color:#1e40af; border:1px solid #93c5fd;',
        warning: 'background:#fffbeb; color:#92400e; border:1px solid #fcd34d;',
        success: 'background:#ecfdf5; color:#065f46; border:1px solid #6ee7b7;',
        error: 'background:#fef2f2; color:#991b1b; border:1px solid #fca5a5;'
      };
      box.style.cssText = 'display:block; margin-top:6px; padding:7px 10px; border-radius:8px; font-size:0.78rem; line-height:1.4; font-weight:600; ' + (styles[type] || styles.info);
      box.innerHTML = htmlMsg;
    }

    function terapkanTampilanSlotMapelRemedial(stage, customHintType, customHintHtml) {
      const selMapel = document.getElementById('inputMapel');
      const btnMorph = document.getElementById('btnMorphCekMapelRemedial');
      if (!selMapel) return;

      loginRemedialUiState.stage = stage;

      if (stage === 'LOCKED') {
        if (btnMorph) btnMorph.style.display = 'none';
        selMapel.style.display = '';
        selMapel.innerHTML = '<option value="">-- Isi NISN / Username terlebih dahulu --</option>';
        selMapel.value = '';
        selMapel.disabled = true;
        setPesanStatusRemedialLogin(customHintType || '', customHintHtml || '');
        return;
      }

      if (stage === 'READY_TO_CHECK') {
        selMapel.innerHTML = '<option value="">-- Klik Cek Daftar Mapel Remedial --</option>';
        selMapel.value = '';
        selMapel.disabled = false;
        selMapel.style.display = 'none';
        if (btnMorph) {
          btnMorph.style.display = 'inline-flex';
          btnMorph.disabled = false;
          btnMorph.innerHTML = '🔍 Cek Daftar Mapel Remedial';
        }
        setPesanStatusRemedialLogin(customHintType || '', customHintHtml || '');
        return;
      }

      if (stage === 'LOADING') {
        selMapel.value = '';
        selMapel.style.display = 'none';
        if (btnMorph) {
          btnMorph.style.display = 'inline-flex';
          btnMorph.disabled = true;
          btnMorph.innerHTML = '⏳ Memuat daftar mapel remedial...';
        }
        setPesanStatusRemedialLogin('', '');
        return;
      }

      if (stage === 'ALL_PASSED') {
        if (btnMorph) btnMorph.style.display = 'none';
        selMapel.style.display = '';
        selMapel.innerHTML = '<option value="">✔ Semua Mata Pelajaran Sudah Tuntas (Tidak Perlu Remedial)</option>';
        selMapel.value = '';
        selMapel.disabled = true;
        setPesanStatusRemedialLogin(customHintType || 'success', customHintHtml || '');
        return;
      }

      // stage === 'SELECT_READY'
      if (btnMorph) btnMorph.style.display = 'none';
      selMapel.style.display = '';
      selMapel.disabled = false;
      setPesanStatusRemedialLogin(customHintType || '', customHintHtml || '');
    }

    function pulihkanDropdownMapelNormalLogin() {
      const sel = document.getElementById('inputMapel');
      const btnMorph = document.getElementById('btnMorphCekMapelRemedial');
      const btnSubmit = document.getElementById('btnLoginSubmit');
      if (!sel) return;
      if (btnMorph) btnMorph.style.display = 'none';
      sel.style.display = '';
      const list = loginRemedialUiState.normalMapelList || [];
      if (list.length > 0) {
        sel.innerHTML = '<option value="">-- Pilih Mata Pelajaran --</option>' +
          list.map(m => `<option value="${escapeHtml(m.mapel)}">${escapeHtml(m.label || m.mapel)}</option>`).join('');
      }
      sel.disabled = false;
      if (btnSubmit) btnSubmit.disabled = false;
      setPesanStatusRemedialLogin('', '');
    }

    function cekDaftarMapelRemedialMurid(isManualTrigger) {
      const userEl = document.getElementById('inputUsername');
      const selMapel = document.getElementById('inputMapel');
      const btnSubmit = document.getElementById('btnLoginSubmit');

      if (!userEl || !selMapel) return;

      const username = String(userEl.value || '').trim();
      if (!username) {
        terapkanTampilanSlotMapelRemedial('LOCKED');
        if (isManualTrigger) {
          bukaDialogCbt({
            type: 'warning',
            title: 'NISN / Username Kosong',
            message: 'Isi NISN / Username terlebih dahulu sebelum mengecek daftar mapel remedial.',
            confirmText: 'OK'
          });
        }
        return;
      }

      if (loginRemedialUiState.normalMapelList.length === 0) {
        simpanDaftarMapelNormalDariSelect();
      }

      const checkKey = username.toLowerCase();
      if (!isManualTrigger && loginRemedialUiState.lastCheckedKey === checkKey) {
        return;
      }
      if (loginRemedialUiState.checking) return;

      loginRemedialUiState.checking = true;
      terapkanTampilanSlotMapelRemedial('LOADING');

      google.script.run
        .withSuccessHandler(res => {
          loginRemedialUiState.checking = false;

          if (!res) {
            terapkanTampilanSlotMapelRemedial('READY_TO_CHECK', 'error', '❌ Tidak menerima respons dari server. Coba klik tombol cek kembali.');
            return;
          }

          if (!res.isModeRemedial && !res.isDiluarJadwalUtama) {
            loginRemedialUiState.isModeRemedial = false;
            if (Array.isArray(res.daftarMapel) && res.daftarMapel.length > 0) {
              loginRemedialUiState.normalMapelList = res.daftarMapel.map(m => ({
                mapel: m.mapel,
                label: m.mapel + (m.jumlahSoal ? ' (' + m.jumlahSoal + ' Soal)' : '')
              }));
            }
            pulihkanDropdownMapelNormalLogin();
            return;
          }

          loginRemedialUiState.isModeRemedial = true;
          loginRemedialUiState.kktp = Number(res.kktp || 76);

          if (!res.success) {
            loginRemedialUiState.lastCheckedKey = '';
            terapkanTampilanSlotMapelRemedial(
              'READY_TO_CHECK',
              'error',
              '❌ ' + escapeHtml(res.message || 'Akun murid dengan NISN / Username tersebut tidak ditemukan.')
            );
            return;
          }

          loginRemedialUiState.lastCheckedKey = checkKey;
          const mapelRemedial = Array.isArray(res.daftarMapel) ? res.daftarMapel : [];
          const namaMurid = (res.student && res.student.nama) ? res.student.nama : username;

          if (mapelRemedial.length === 0) {
            if (btnSubmit) btnSubmit.disabled = false;
            terapkanTampilanSlotMapelRemedial(
              'ALL_PASSED',
              'success',
              `🎉 Selamat <strong>${escapeHtml(namaMurid)}</strong>! Seluruh mata pelajaran kamu sudah tuntas mencapai KKTP (<strong>${loginRemedialUiState.kktp}</strong>), sehingga tidak perlu mengikuti remedial.`
            );
            return;
          }

          if (btnSubmit) btnSubmit.disabled = false;
          selMapel.innerHTML = '<option value="">-- Pilih Mata Pelajaran Remedial (' + mapelRemedial.length + ' Mapel) --</option>' +
            mapelRemedial.map(m => {
              const sesiTxt = m.sesiLabel || ('Perbaikan ' + Number(m.percobaanBerikutnya || 1));
              const ketNilai = (m.nilaiTerakhir !== undefined && m.nilaiTerakhir !== null)
                ? ` • Nilai: ${m.nilaiTerakhir} (KKTP: ${m.kktp || loginRemedialUiState.kktp})`
                : '';
              return `<option value="${escapeHtml(m.mapel)}">${escapeHtml(m.mapel)} — ${escapeHtml(sesiTxt + ketNilai)}</option>`;
            }).join('');

          terapkanTampilanSlotMapelRemedial(
            'SELECT_READY',
            'success',
            `✅ Ditemukan <strong>${mapelRemedial.length} mapel remedial</strong> untuk <strong>${escapeHtml(namaMurid)}</strong>. Silakan pilih mata pelajaran pada daftar di atas.`
          );
          selMapel.focus();
        })
        .withFailureHandler(err => {
          loginRemedialUiState.checking = false;
          terapkanTampilanSlotMapelRemedial(
            'READY_TO_CHECK',
            'error',
            '❌ Gagal memeriksa daftar mapel remedial: ' + escapeHtml((err && err.message) || 'Gangguan jaringan.')
          );
        })
        .getMapelRemedialMurid({ username: username });
    }

    function initLoginRemedialFilterUi() {
      const userEl = document.getElementById('inputUsername');
      const pinEl = document.getElementById('inputPin');
      const tokenEl = document.getElementById('inputToken');
      const selMapel = document.getElementById('inputMapel');

      // Matikan total autofill & deteksi password manager khusus form login murid
      const studentForm = (userEl && userEl.closest('form')) ||
        (pinEl && pinEl.closest('form')) ||
        (tokenEl && tokenEl.closest('form'));
      if (studentForm) {
        studentForm.setAttribute('autocomplete', 'off');
        if (!studentForm.dataset.autofillBlocked) {
          studentForm.dataset.autofillBlocked = '1';
          studentForm.addEventListener('submit', ev => ev.preventDefault());
        }
      }

      [userEl, pinEl, tokenEl].forEach(el => {
        if (!el) return;
        el.setAttribute('autocomplete', 'off');
        el.setAttribute('autocorrect', 'off');
        el.setAttribute('autocapitalize', 'off');
        el.setAttribute('spellcheck', 'false');
        el.setAttribute('name', 'field_' + Math.random().toString(36).slice(2));
      });

      if (pinEl) {
        pinEl.setAttribute('type', 'text');
        pinEl.dataset.pinMasked = '1';
        pinEl.style.webkitTextSecurity = 'disc';
        pinEl.style.setProperty('-webkit-text-security', 'disc');
        pinEl.style.setProperty('text-security', 'disc');

        const toggleBtn = pinEl.parentElement && pinEl.parentElement.querySelector('.btn-toggle-pin');
        if (toggleBtn && !toggleBtn.dataset.customPinBound) {
          toggleBtn.dataset.customPinBound = '1';
          toggleBtn.removeAttribute('onclick');
          toggleBtn.addEventListener('click', ev => {
            ev.preventDefault();
            const isMasked = pinEl.dataset.pinMasked !== '0';
            const nextMask = isMasked ? 'none' : 'disc';
            pinEl.dataset.pinMasked = isMasked ? '0' : '1';
            pinEl.setAttribute('type', 'text');
            pinEl.style.webkitTextSecurity = nextMask;
            pinEl.style.setProperty('-webkit-text-security', nextMask);
            pinEl.style.setProperty('text-security', nextMask);
            toggleBtn.classList.toggle('active', isMasked);
          });
        }
      }

      if (!userEl || !selMapel || selMapel.dataset.remedialHooked === '1') return;
      selMapel.dataset.remedialHooked = '1';

      // Bersihkan elemen lama di bawah PIN jika masih tersisa dari sesi sebelumnya
      const legacyWrap = document.getElementById('loginRemedialActionWrap');
      if (legacyWrap) legacyWrap.remove();

      simpanDaftarMapelNormalDariSelect();

      // Sisipkan tombol morphing dan pesan inline tepat di slot pemilihan mata pelajaran
      const btnMorph = document.createElement('button');
      btnMorph.type = 'button';
      btnMorph.id = 'btnMorphCekMapelRemedial';
      btnMorph.className = 'btn btn-warning';
      btnMorph.style.cssText = 'display:none; width:100%; justify-content:center; align-items:center; gap:8px; padding:10px 14px; font-size:0.88rem; font-weight:800; border-radius:10px;';
      btnMorph.innerHTML = '🔍 Cek Daftar Mapel Remedial';
      btnMorph.addEventListener('click', () => cekDaftarMapelRemedialMurid(true));

      const inlineHint = document.createElement('div');
      inlineHint.id = 'loginMapelInlineHint';
      inlineHint.style.display = 'none';

      selMapel.insertAdjacentElement('afterend', btnMorph);
      btnMorph.insertAdjacentElement('afterend', inlineHint);

      const syncSlotDariUsername = () => {
        if (!loginRemedialUiState.isModeRemedial) return;
        const val = String(userEl.value || '').trim();
        if (!val) {
          loginRemedialUiState.lastCheckedKey = '';
          terapkanTampilanSlotMapelRemedial('LOCKED');
          return;
        }
        if (val.toLowerCase() !== loginRemedialUiState.lastCheckedKey) {
          loginRemedialUiState.lastCheckedKey = '';
          terapkanTampilanSlotMapelRemedial('READY_TO_CHECK');
        }
      };

      userEl.addEventListener('input', syncSlotDariUsername);
      userEl.addEventListener('blur', syncSlotDariUsername);
      userEl.addEventListener('keydown', ev => {
        if (ev.key === 'Enter' && loginRemedialUiState.isModeRemedial && !String(selMapel.value || '').trim()) {
          ev.preventDefault();
          cekDaftarMapelRemedialMurid(true);
        }
      });

      // Deteksi otomatis mode remedial / di luar jadwal utama dari server saat halaman login dibuka
      if (typeof google !== 'undefined' && google.script && google.script.run) {
        google.script.run
          .withSuccessHandler(boot => {
            if (!boot) return;
            if (Array.isArray(boot.daftarMapel) && boot.daftarMapel.length > 0) {
              loginRemedialUiState.normalMapelList = boot.daftarMapel.map(m => ({
                mapel: m.mapel,
                label: m.mapel + (m.jumlahSoal ? ' (' + m.jumlahSoal + ' Soal)' : '')
              }));
            }
            const aktifRemedial = Boolean(boot.isDiluarJadwalUtama || boot.izinkanKirimUlang);
            if (aktifRemedial) {
              loginRemedialUiState.isModeRemedial = true;
              loginRemedialUiState.kktp = Number(boot.kktp || 76);
              const existingUser = String(userEl.value || '').trim();
              terapkanTampilanSlotMapelRemedial(existingUser ? 'READY_TO_CHECK' : 'LOCKED');
            } else {
              loginRemedialUiState.isModeRemedial = false;
              pulihkanDropdownMapelNormalLogin();
            }
          })
          .getBootData();
      }
    }

    if (document.readyState === 'loading') {
      document.addEventListener('DOMContentLoaded', initLoginRemedialFilterUi);
    } else {
      setTimeout(initLoginRemedialFilterUi, 0);
    }

    function handleLogin(e) {
      e.preventDefault();
      const btn = document.getElementById('btnLoginSubmit');
      const creds = {
        mapel: document.getElementById('inputMapel').value,
        username: document.getElementById('inputUsername').value,
        pin: document.getElementById('inputPin').value,
        token: document.getElementById('inputToken').value
      };

      if (!String(creds.mapel || '').trim()) {
        bukaDialogCbt({
          type: 'warning',
          title: 'Mata Pelajaran Belum Dipilih',
          message: '⚠️ Anda belum memilih mata pelajaran yang akan dikerjakan.',
          confirmText: 'Pilih Mata Pelajaran'
        });
        return;
      }

      btn.disabled = true;
      btn.textContent = 'Memverifikasi Akun...';

      google.script.run
        .withSuccessHandler(res => {
          btn.disabled = false;
          btn.textContent = 'Masuk & Muat Naskah Soal →';

          if (!res || !res.success) {
            bukaDialogCbt({
              type: 'error',
              title: 'Login Gagal',
              message: (res && res.message) ? res.message : 'Periksa kembali Username, PIN, atau Token Ujian Anda.',
              confirmText: 'Periksa Kembali'
            });
            return;
          }

          if (!res.exam.soalList || res.exam.soalList.length === 0) {
            bukaDialogCbt({
              type: 'error',
              title: 'Naskah Soal Kosong',
              message: 'Belum ada butir soal untuk mata pelajaran ' + res.exam.mapel + '.',
              confirmText: 'Tutup'
            });
            return;
          }

          const totalSec = (Number(res.exam.waktuMenit) || 90) * 60;
          let initialSisa = totalSec;
          let initialAns = {};
          let initialFlags = {};
          let initialTab = 0;
          let recovered = false;

          const remedialCtx = (res.remedialContext && res.remedialContext.isRemedial)
            ? res.remedialContext
            : null;

          if (res.recoveredDraft) {
            recovered = true;
            initialAns = res.recoveredDraft.jawaban || {};
            initialFlags = res.recoveredDraft.ragu || {};
            initialTab = Number(res.recoveredDraft.pindahTab || 0);
            const terpakaiSec = Number(res.recoveredDraft.durasiMenit || 0) * 60;
            initialSisa = Math.max(60, totalSec - terpakaiSec);
          } else if (remedialCtx) {
            // Sesi baru remedial wajib dimulai dalam keadaan jawaban kosong
            initialAns = {};
            initialFlags = {};
          }

          const jodohMap = {};
          res.exam.soalList.forEach(s => {
            if (s.jenis === 'JODOH' && Array.isArray(s.jodohPilihan)) {
              const copy = s.jodohPilihan.slice();
              for (let i = copy.length - 1; i > 0; i--) {
                const j = Math.floor(Math.random() * (i + 1));
                [copy[i], copy[j]] = [copy[j], copy[i]];
              }
              jodohMap[s.no] = copy;
            }
          });

          const statusAbkSiswa = Boolean(res.student && (res.student.isAbk === true || res.student.isABK === true));
          res.student.isAbk = statusAbkSiswa;
          res.student.isABK = statusAbkSiswa;

          const sesiLabelResolved = res.sesiLabel ||
            (remedialCtx ? (remedialCtx.sesiLabel || ('Perbaikan ' + Number(remedialCtx.percobaanKe || 1))) : 'Ujian Utama');

          appState = {
            phase: 'CONFIRM',
            sesiLabel: sesiLabelResolved,
            student: res.student,
            exam: res.exam,
            remedialContext: remedialCtx,
            answers: initialAns,
            flags: initialFlags,
            jodohShuffled: jodohMap,
            currentIndex: 0,
            totalDetik: totalSec,
            sisaDetik: initialSisa,
            pindahTab: initialTab,
            hasRecoveredDraft: recovered
          };

          if (statusAbkSiswa) {
            document.body.classList.add('abk-mode');
          } else {
            document.body.classList.remove('abk-mode');
          }

          simpanLokal();
          pulihkanTampilanAktif();
        })
        .withFailureHandler(err => {
          btn.disabled = false;
          btn.textContent = 'Masuk & Muat Naskah Soal →';
          bukaDialogCbt({
            type: 'error',
            title: 'Gangguan Koneksi',
            message: 'Gagal menghubungi server: ' + err.message,
            confirmText: 'Coba Lagi'
          });
        })
        .loginDanMuatSoal(creds);
    }

    function pulihkanTampilanAktif() {
      applySchoolBranding(appState.exam);
      document.getElementById('hudExamTitle').textContent =
        (appState.exam.judulUjian || 'CBT Asesmen') + ' • ' + appState.exam.mapel;

      if (appState.phase === 'CONFIRM') {
        document.getElementById('confNama').textContent = appState.student.nama;
        document.getElementById('confUser').textContent = appState.student.noAbsen + ' / ' + appState.student.username;
        document.getElementById('confMapel').textContent = appState.exam.mapel;

        const remCtx = appState.remedialContext;
        const isRemedialSesi = Boolean(remCtx && remCtx.isRemedial);
        const sesiText = isRemedialSesi
          ? (remCtx.sesiLabel || ('Perbaikan ' + Number(remCtx.percobaanKe || 1)))
          : (appState.sesiLabel || (appState.exam && appState.exam.sesiLabel) || 'Ujian Utama');

        let sesiRow = document.getElementById('confSesiRow');
        if (!sesiRow) {
          const mapelEl = document.getElementById('confMapel');
          const mapelTr = mapelEl ? mapelEl.closest('tr') : null;
          if (mapelTr && mapelTr.parentNode) {
            sesiRow = document.createElement('tr');
            sesiRow.id = 'confSesiRow';
            sesiRow.innerHTML = '<td style="color:var(--muted); font-weight:600;">Status / Sesi Ujian</td><td id="confSesiVal"></td>';
            mapelTr.insertAdjacentElement('afterend', sesiRow);
          } else if (mapelEl && mapelEl.parentElement && mapelEl.parentElement.parentNode) {
            sesiRow = document.createElement('div');
            sesiRow.id = 'confSesiRow';
            sesiRow.style.cssText = 'display:flex; justify-content:space-between; align-items:center; padding:8px 0; border-bottom:1px solid var(--border);';
            sesiRow.innerHTML = '<span style="color:var(--muted); font-weight:600;">Status / Sesi Ujian</span><span id="confSesiVal"></span>';
            mapelEl.parentElement.insertAdjacentElement('afterend', sesiRow);
          }
        }
        const sesiValEl = document.getElementById('confSesiVal') || document.getElementById('confSesiBadge');
        if (sesiValEl) {
          if (isRemedialSesi) {
            sesiValEl.innerHTML = `<span style="display:inline-flex; align-items:center; gap:6px; background:#fef3c7; color:#92400e; border:1.5px solid #f59e0b; padding:3px 12px; border-radius:999px; font-size:0.8rem; font-weight:800; letter-spacing:0.3px;">🟠 ${escapeHtml(sesiText)}</span>`;
          } else {
            sesiValEl.innerHTML = `<span style="display:inline-flex; align-items:center; gap:6px; background:#dbeafe; color:#1e40af; border:1.5px solid #3b82f6; padding:3px 12px; border-radius:999px; font-size:0.8rem; font-weight:800; letter-spacing:0.3px;">🔵 ${escapeHtml(sesiText)}</span>`;
          }
        }

        document.getElementById('confJmlSoal').textContent = appState.exam.soalList.length + ' Butir Soal';
        document.getElementById('confWaktu').textContent = appState.exam.waktuMenit + ' Menit';
        document.getElementById('confDraftRow').style.display = appState.hasRecoveredDraft ? 'table-row' : 'none';
        document.getElementById('confAbkNotice').style.display = appState.student.isABK ? 'block' : 'none';
        setScreen('screenConfirm');
      } else if (appState.phase === 'IN_PROGRESS') {
        masukKeLayarUjian();
      } else if (appState.phase === 'PENDING_SUBMIT') {
        setScreen('screenPending');
        mulaiAntreanOffline();
      }
    }

    var proctoringCameraStream = null;
    var proctoringHiddenVideo = null;
    var snapshotCameraInterval = null;
    var isSendingSnapshot = false;

    async function mulaiKameraProctoringMurid() {
      try {
        if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) return;
        if (proctoringCameraStream && proctoringCameraStream.getVideoTracks().some(t => t.readyState === 'live')) {
          return;
        }
        const stream = await navigator.mediaDevices.getUserMedia({
          video: { facingMode: 'user', width: 320, height: 240 },
          audio: false
        });
        if (appState.phase !== 'IN_PROGRESS') {
          stream.getTracks().forEach(t => { try { t.stop(); } catch (e) {} });
          return;
        }
        proctoringCameraStream = stream;
        if (!proctoringHiddenVideo) {
          proctoringHiddenVideo = document.createElement('video');
          proctoringHiddenVideo.muted = true;
          proctoringHiddenVideo.playsInline = true;
          proctoringHiddenVideo.setAttribute('playsinline', '');
        }
        proctoringHiddenVideo.srcObject = stream;
        await proctoringHiddenVideo.play().catch(() => {});
        setTimeout(() => {
          if (appState.phase === 'IN_PROGRESS' && navigator.onLine) {
            ambilDanKirimSnapshotKamera();
          }
        }, 2500);
      } catch (err) {
        // Tangani secara senyap jika perangkat tidak memiliki kamera atau izin ditolak
        proctoringCameraStream = null;
      }
    }

    function mulaiMengerjakan() {
      appState.phase = 'IN_PROGRESS';
      simpanLokal();
      masukFullscreenSiswa(false);
      masukKeLayarUjian();
      kirimDraftCloud();
    }

    function isSiswaAbkAktif() {
      return Boolean(appState.student && (appState.student.isAbk === true || appState.student.isABK === true));
    }

    function sinkronkanTombolBacakanSiswa() {
      const slot = document.getElementById('examTtsBtnSlot');
      if (!slot) return;
      if (isSiswaAbkAktif()) {
        slot.innerHTML = `
          <button type="button" id="btnBacakanSoalSiswa" class="btn btn-outline" style="padding:5px 10px; font-size:0.8rem;" onclick="bacakanSoalAktif()" title="Bacakan teks soal (Khusus Siswa ABK)">
            🔊 Bacakan Soal
          </button>`;
      } else {
        slot.innerHTML = '';
        if ('speechSynthesis' in window) {
          try { window.speechSynthesis.cancel(); } catch (e) {}
        }
      }
    }

    function masukKeLayarUjian() {
      setScreen('screenExam');
      const isAbk = isSiswaAbkAktif();
      document.getElementById('examStudentName').textContent = appState.student.nama;
      document.getElementById('examMapelLabel').textContent = appState.exam.mapel;
      document.getElementById('badgeAbkExam').style.display = isAbk ? 'inline-flex' : 'none';

      const remCtx = appState.remedialContext;
      const isRemedial = Boolean(remCtx && remCtx.isRemedial);
      let badgeRemEl = document.getElementById('badgeRemedialExam');
      if (!badgeRemEl) {
        const anchorBadge = document.getElementById('badgeAbkExam') || document.getElementById('examMapelLabel');
        if (anchorBadge && anchorBadge.parentNode) {
          badgeRemEl = document.createElement('span');
          badgeRemEl.id = 'badgeRemedialExam';
          anchorBadge.insertAdjacentElement('afterend', badgeRemEl);
        }
      }
      if (badgeRemEl) {
        if (isRemedial) {
          const percobaanKe = Number(remCtx.percobaanKe || 1);
          badgeRemEl.style.cssText = 'display:inline-flex; align-items:center; gap:5px; background:#fef3c7; color:#92400e; border:1.5px solid #f59e0b; padding:3px 10px; border-radius:999px; font-size:0.75rem; font-weight:800; letter-spacing:0.3px; margin-left:6px;';
          badgeRemEl.textContent = `MODE PERBAIKAN (REMIDIAL KE-${percobaanKe} DARI 3)`;
        } else {
          badgeRemEl.style.display = 'none';
          badgeRemEl.textContent = '';
        }
      }

      sinkronkanTombolBacakanSiswa();

      if (needsFullscreenResumeOverlay && !isDocumentFullscreen()) {
        tampilkanOverlayPemulihanFullscreen();
      } else {
        needsFullscreenResumeOverlay = false;
        masukFullscreenSiswa(false);
      }
      updateFullscreenUiState();

      if ((!jadwalHariIniList || jadwalHariIniList.length === 0) && typeof google !== 'undefined' && google.script) {
        google.script.run.withSuccessHandler(d => {
          if (d && d.serverNowMs) serverClockOffsetMs = Number(d.serverNowMs) - Date.now();
          if (d && Array.isArray(d.jadwalHariIni)) {
            jadwalHariIniList = d.jadwalHariIni;
            updateJamHeaderDanTicker();
          }
        }).getBootData();
      }

      renderNavigasi();
      renderSoalAktif();
      mulaiTimer();
      mulaiAutosaveCloudLoop();
      mulaiKameraProctoringMurid();
      mulaiSnapshotKameraLoop();
    }

    // =========================================================
    // TIMER MUNDUR & AUTOSAVE CLOUD
    // =========================================================
    function mulaiTimer() {
      clearInterval(timerInterval);
      updateTampilanTimer();
      timerInterval = setInterval(() => {
        if (appState.phase !== 'IN_PROGRESS') {
          clearInterval(timerInterval);
          return;
        }
        appState.sisaDetik--;
        if (appState.sisaDetik % 5 === 0) simpanLokal();
        updateTampilanTimer();

        if (appState.sisaDetik <= 0) {
          clearInterval(timerInterval);
          appState.sisaDetik = 0;
          simpanLokal();
          tanganiWaktuHabis();
        }
      }, 1000);
    }

    function updateTampilanTimer() {
      const s = Math.max(0, appState.sisaDetik);
      const m = Math.floor(s / 60);
      const d = s % 60;
      const str = String(m).padStart(2, '0') + ':' + String(d).padStart(2, '0');
      document.getElementById('timerDisplay').textContent = str;
      const pill = document.getElementById('timerPill');
      if (s <= 300) pill.classList.add('danger');
      else pill.classList.remove('danger');
    }

    function mulaiSnapshotKameraLoop() {
      clearInterval(snapshotCameraInterval);
      snapshotCameraInterval = setInterval(() => {
        if (appState.phase !== 'IN_PROGRESS') {
          clearInterval(snapshotCameraInterval);
          hentikanKameraProctoringMurid();
          return;
        }
        if (navigator.onLine) {
          ambilDanKirimSnapshotKamera();
        }
      }, 20000);
    }

    function ambilDanKirimSnapshotKamera() {
      if (isSendingSnapshot || appState.phase !== 'IN_PROGRESS') return;
      if (typeof google === 'undefined' || !google.script || !appState.student || !appState.exam) return;
      if (!proctoringCameraStream || !proctoringHiddenVideo) return;

      const tracks = proctoringCameraStream.getVideoTracks();
      if (!tracks || tracks.length === 0 || tracks[0].readyState !== 'live') return;
      if (proctoringHiddenVideo.readyState < 2) return;

      try {
        const canvas = document.createElement('canvas');
        canvas.width = 320;
        canvas.height = 240;
        const ctx = canvas.getContext('2d');
        if (!ctx) return;

        ctx.drawImage(proctoringHiddenVideo, 0, 0, 320, 240);
        const dataFotoBase64 = canvas.toDataURL('image/jpeg', 0.45);
        if (!dataFotoBase64 || dataFotoBase64.length < 100) return;

        isSendingSnapshot = true;
        google.script.run
          .withSuccessHandler(res => {
            isSendingSnapshot = false;
            if (res && res.pesanPengawas &&
                String(res.pesanPengawas.statusPesan || res.pesanPengawas.status || 'BELUM_DIBALAS').trim().toUpperCase() === 'BELUM_DIBALAS' &&
                String(res.pesanPengawas.isiPesan || res.pesanPengawas.pesan || '').trim() !== '') {
              tampilkanModalPeringatanPengawasMurid(res.pesanPengawas);
            }
          })
          .withFailureHandler(() => { isSendingSnapshot = false; })
          .kirimSnapshotKameraMurid({
            noAbsen: appState.student.noAbsen,
            username: appState.student.username,
            namaMurid: appState.student.nama,
            mapel: appState.exam.mapel,
            dataFotoBase64: dataFotoBase64
          });
      } catch (e) {
        isSendingSnapshot = false;
      }
    }

    function mulaiAutosaveCloudLoop() {
      clearInterval(cloudSyncInterval);
      cloudSyncInterval = setInterval(() => {
        if (appState.phase === 'IN_PROGRESS' && navigator.onLine) {
          kirimDraftCloud();
        }
      }, 30000);
    }

    function jadwalkanDraftCloud() {
      simpanLokal();
      clearTimeout(cloudDebounceTimer);
      cloudDebounceTimer = setTimeout(() => {
        if (appState.phase === 'IN_PROGRESS' && navigator.onLine) {
          kirimDraftCloud();
        }
      }, 4000);
    }

    function kirimDraftCloud() {
      if (typeof google === 'undefined' || !google.script || !appState.student || !appState.exam) return;
      const durasiTerpakai = Math.max(1, Math.round((appState.totalDetik - appState.sisaDetik) / 60));
      const payload = {
        mapel: appState.exam.mapel,
        agenda: appState.exam.agenda,
        noAbsen: appState.student.noAbsen,
        username: appState.student.username,
        namaMurid: appState.student.nama,
        durasiMenit: durasiTerpakai,
        pindahTab: appState.pindahTab || 0,
        jawaban: appState.answers,
        ragu: appState.flags || {}
      };

      google.script.run
        .withSuccessHandler(res => {
          if (res && res.alreadySubmitted) {
            clearInterval(timerInterval);
            clearInterval(cloudSyncInterval);
            bersihkanLokal();
            bukaDialogCbt({
              type: 'success',
              title: 'Ujian Sudah Tersimpan',
              message: 'Jawaban Anda sudah tercatat selesai di server.',
              confirmText: 'Selesai',
              onConfirm: () => muatUlangAplikasiGas(true)
            });
            return;
          }

          const statusPesanSrv = String((res && res.pesanPengawas && (res.pesanPengawas.statusPesan || res.pesanPengawas.status)) || 'BELUM_DIBALAS').trim().toUpperCase();
          if (res && res.pesanPengawas &&
              statusPesanSrv === 'BELUM_DIBALAS' &&
              String(res.pesanPengawas.isiPesan || res.pesanPengawas.pesan || '').trim() !== '') {
            tampilkanModalPeringatanPengawasMurid(res.pesanPengawas);
          }
        })
        .simpanDraftJawaban(payload);
    }

    function tampilkanModalPeringatanPengawasMurid(pesanObj) {
      if (appState.phase !== 'IN_PROGRESS') return;

      const pengirim = String(pesanObj.pengirimGuru || pesanObj.pengirim || pesanObj.namaPengirim || 'Guru / Pengawas').trim();
      const waktuKirim = String(pesanObj.waktuKirimWib || pesanObj.waktuKirim || pesanObj.jamKirim || pesanObj.timestamp || '-').trim();
      const isiPesan = String(pesanObj.isiPesan || pesanObj.pesan || '').trim();
      const msgKey = String(pesanObj.id || pesanObj.rowIndex || (waktuKirim + '|' + isiPesan));

      let modal = document.getElementById('modalPeringatanPengawasMurid');
      if (modal && modal.classList.contains('open') && modal.dataset.activeMsgKey === msgKey) {
        return;
      }

      if (!modal) {
        modal = document.createElement('div');
        modal.id = 'modalPeringatanPengawasMurid';
        modal.className = 'modal-backdrop';
        modal.style.zIndex = '9999';
        modal.setAttribute('role', 'dialog');
        modal.setAttribute('aria-modal', 'true');
        modal.addEventListener('click', ev => {
          ev.stopPropagation();
          ev.preventDefault();
        });
        document.body.appendChild(modal);
      }

      modal.dataset.activeMsgKey = msgKey;
      modal.innerHTML = `
        <div class="modal-card" style="max-width:480px; border:2.5px solid #f59e0b; text-align:left; box-shadow:0 20px 45px rgba(15,23,42,0.35);">
          <div style="display:flex; align-items:center; gap:10px; margin-bottom:10px;">
            <span style="display:inline-flex; align-items:center; justify-content:center; width:40px; height:40px; border-radius:50%; background:#fef3c7; color:#b45309; font-size:1.3rem;">⚠️</span>
            <div>
              <h3 style="margin:0; color:#92400e; font-size:1.05rem;">Pesan Peringatan dari Pengawas</h3>
              <div id="mPeringatanMeta" style="font-size:0.78rem; color:#475569; margin-top:2px;"></div>
            </div>
          </div>

          <div id="mPeringatanIsiBox" style="background:#fffbeb; border:1.5px solid #fcd34d; color:#1e293b; padding:12px 14px; border-radius:10px; font-size:0.94rem; font-weight:700; line-height:1.45; margin-bottom:14px; white-space:pre-wrap;"></div>

          <div class="form-group" style="margin-bottom:10px;">
            <label for="inputBalasanPesanPengawas" style="font-weight:800; color:#334155;">Balasan Anda (Wajib diisi untuk melanjutkan ujian) *</label>
            <textarea id="inputBalasanPesanPengawas" class="form-control" rows="2" placeholder="Tulis Balasan Anda..."></textarea>
          </div>

          <div id="mPeringatanErrorBox" style="display:none; color:#991b1b; background:#fef2f2; border:1px solid #fca5a5; padding:7px 10px; border-radius:8px; font-size:0.8rem; font-weight:600; margin-bottom:10px;"></div>

          <button type="button" class="btn btn-warning btn-block" id="btnKirimBalasanPengawasMurid" style="font-weight:800; padding:11px 14px;">
            Kirim Balasan &amp; Lanjutkan Ujian
          </button>
        </div>
      `;

      document.getElementById('mPeringatanMeta').innerHTML =
        `Pengirim: <strong>${escapeHtml(pengirim)}</strong> • Waktu: <strong>${escapeHtml(waktuKirim)} WIB</strong>`;
      document.getElementById('mPeringatanIsiBox').textContent = isiPesan;

      if (!window.__escGuardPesanPengawasAttached) {
        window.__escGuardPesanPengawasAttached = true;
        document.addEventListener('keydown', ev => {
          const activeModal = document.getElementById('modalPeringatanPengawasMurid');
          if (ev.key === 'Escape' && activeModal && activeModal.classList.contains('open')) {
            ev.preventDefault();
            ev.stopImmediatePropagation();
          }
        }, true);
      }

      const txtBalas = document.getElementById('inputBalasanPesanPengawas');
      const errBox = document.getElementById('mPeringatanErrorBox');
      const btnKirim = document.getElementById('btnKirimBalasanPengawasMurid');

      btnKirim.onclick = () => {
        const isiBalasan = String(txtBalas.value || '').trim();
        if (!isiBalasan) {
          errBox.textContent = '⚠️ Anda wajib menuliskan balasan terlebih dahulu sebelum melanjutkan ujian.';
          errBox.style.display = 'block';
          txtBalas.focus();
          return;
        }

        errBox.style.display = 'none';
        btnKirim.disabled = true;
        btnKirim.textContent = 'Mengirim Balasan...';

        google.script.run
          .withSuccessHandler(resp => {
            btnKirim.disabled = false;
            btnKirim.textContent = 'Kirim Balasan & Lanjutkan Ujian';
            if (resp && resp.success === false) {
              errBox.textContent = '❌ ' + (resp.message || 'Gagal mengirim balasan. Coba lagi.');
              errBox.style.display = 'block';
              return;
            }
            modal.classList.remove('open');
            modal.dataset.activeMsgKey = '';
          })
          .withFailureHandler(err => {
            btnKirim.disabled = false;
            btnKirim.textContent = 'Kirim Balasan & Lanjutkan Ujian';
            errBox.textContent = '❌ Gagal terhubung ke server: ' + ((err && err.message) || 'Periksa koneksi internet.');
            errBox.style.display = 'block';
          })
          .kirimBalasanMurid({
            idPesan: pesanObj.id || pesanObj.rowIndex || '',
            noAbsen: appState.student.noAbsen,
            username: appState.student.username,
            namaMurid: appState.student.nama,
            mapel: appState.exam.mapel,
            isiBalasan: isiBalasan
          });
      };

      modal.classList.add('open');
      setTimeout(() => { if (txtBalas) txtBalas.focus(); }, 100);
    }

    // =========================================================
    // RENDER SOAL & NAVIGASI (6 TIPE SOAL)
    // =========================================================
    function escapeHtml(str) {
      return String(str || '')
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;')
        .replace(/'/g, '&#39;')
        .replace(/\n/g, '<br>');
    }

    function escapeJsAttr(str) {
      return escapeHtml(
        String(str ?? '')
          .replace(/\\/g, '\\\\')
          .replace(/'/g, "\\'")
          .replace(/\r?\n/g, ' ')
      );
    }

    /**
     * Mengonversi pecahan biasa (1/2) & pecahan campuran (2 1/4) menjadi pecahan susun garis horizontal,
     * sekaligus melindungi blok rumus KaTeX ($...$), URL (https://...), tanggal (30/11/2026), dan tahun ajaran (2026/2027).
     */
    function formatPecahanMatematika(teks) {
      const raw = String(teks ?? '');
      if (!raw) return '';

      const protectedTokens = [];
      const pushToken = (htmlSnippet) => {
        const idx = protectedTokens.length;
        protectedTokens.push(htmlSnippet);
        return '\uE000MATH_' + idx + '\uE001';
      };

      // 1. Lindungi blok rumus KaTeX ($...$ / $$...$$), URL, format tanggal (DD/MM/YYYY), & Tahun Ajaran (YYYY/YYYY)
      const shieldRegex = /(\$\$[\s\S]+?\$\$|\$[^\n$]+?\$|\b(?:https?:\/\/|www\.)[^\s<>"']+|\b(?:\d{1,2}\/\d{1,2}\/\d{2,4}|\d{4}\/\d{1,2}\/\d{1,2}|\d{4}\/\d{4})\b)/gi;
      const shieldedText = raw.replace(shieldRegex, (match) => pushToken(escapeHtml(match)));

      // 2. Escape karakter HTML pada teks biasa di luar token terlindungi
      let safeHtml = escapeHtml(shieldedText);

      // 3. Konversi Pecahan Campuran (contoh: 2 1/4) -> bilangan bulat sejajar tengah + pecahan susun
      safeHtml = safeHtml.replace(/(^|[^\d\/\w.,-])(\d+)[ \t]+(\d+)\s*\/\s*(\d+)(?=$|[^\d\/\w])/g, (full, prefix, whole, num, den) => {
        if (Number(den) === 0) return full;
        const fracHtml =
          `<span class="math-mixed" aria-label="${whole} ${num}/${den}">` +
            `<span class="math-whole">${whole}</span>` +
            `<span class="math-frac">` +
              `<span class="math-num">${num}</span>` +
              `<span class="math-sr">/</span>` +
              `<span class="math-den">${den}</span>` +
            `</span>` +
          `</span>`;
        return prefix + pushToken(fracHtml);
      });

      // 4. Konversi Pecahan Biasa (contoh: 3/4) -> pecahan susun atas-bawah
      safeHtml = safeHtml.replace(/(^|[^\d\/\w.,-])(\d+)\s*\/\s*(\d+)(?=$|[^\d\/\w])/g, (full, prefix, num, den) => {
        if (Number(den) === 0) return full;
        const fracHtml =
          `<span class="math-frac" aria-label="${num}/${den}">` +
            `<span class="math-num">${num}</span>` +
            `<span class="math-sr">/</span>` +
            `<span class="math-den">${den}</span>` +
          `</span>`;
        return prefix + pushToken(fracHtml);
      });

      // 5. Kembalikan seluruh token terlindungi & pecahan yang sudah terformat
      return safeHtml.replace(/\uE000MATH_(\d+)\uE001/g, (_, idx) => protectedTokens[Number(idx)] || '');
    }

    /**
     * Merender ekspresi KaTeX ($...$ dan $$...$$) pada elemen DOM setelah konten dinamis dimuat.
     */
    function renderMatematikaContainer(target) {
      const el = typeof target === 'string' ? document.getElementById(target) : target;
      if (!el || typeof window.renderMathInElement !== 'function') return;
      try {
        window.renderMathInElement(el, {
          delimiters: [
            { left: '$$', right: '$$', display: true },
            { left: '$', right: '$', display: false }
          ],
          throwOnError: false,
          strict: false
        });
      } catch (e) {}
    }

    function parseKontenOpsi(rawOpsi) {
      const raw = String(rawOpsi ?? '');
      const match = raw.match(/\[IMG:\s*([^\]]+?)\s*\]/i);
      if (!match) {
        return {
          teks: raw.trim(),
          gambarUrl: '',
          rawGambarUrl: '',
          hasImage: false
        };
      }
      const rawUrl = String(match[1] || '').trim();
      const teksBersih = raw.replace(/\[IMG:\s*([^\]]+?)\s*\]/gi, '').trim();
      return {
        teks: teksBersih,
        gambarUrl: konversiUrlPreviewGambar(rawUrl),
        rawGambarUrl: rawUrl,
        hasImage: Boolean(rawUrl)
      };
    }

    function gabungKontenOpsi(teks, gambarUrl) {
      const cleanText = String(teks || '').replace(/\[IMG:\s*([^\]]+?)\s*\]/gi, '').trim();
      const cleanUrl = String(gambarUrl || '').trim();
      if (!cleanUrl) return cleanText;
      return cleanText ? (cleanText + ' [IMG:' + cleanUrl + ']') : ('[IMG:' + cleanUrl + ']');
    }

    function bukaZoomGambarOpsi(url, title) {
      const modal = document.getElementById('modalZoomGambarOpsi');
      const imgEl = document.getElementById('zoomGambarOpsiImg');
      const titleEl = document.getElementById('zoomGambarOpsiTitle');
      if (!modal || !imgEl) return;
      imgEl.src = konversiUrlPreviewGambar(url);
      if (titleEl) titleEl.textContent = title || 'Perbesaran Gambar Opsi';
      modal.classList.add('open');
    }

    function tutupZoomGambarOpsi() {
      const modal = document.getElementById('modalZoomGambarOpsi');
      const imgEl = document.getElementById('zoomGambarOpsiImg');
      if (modal) modal.classList.remove('open');
      if (imgEl) imgEl.removeAttribute('src');
    }

    function renderKontenOpsi(teksOpsi, labelOpsi) {
      const parsed = parseKontenOpsi(teksOpsi);
      if (!parsed.hasImage) {
        return formatPecahanMatematika(parsed.teks);
      }
      const safeUrl = escapeHtml(parsed.gambarUrl);
      const safeLabel = escapeHtml(labelOpsi || 'Opsi Jawaban');
      const imgHtml = `
        <div class="opt-img-box">
          <img class="opt-img-thumb" src="${safeUrl}" alt="${safeLabel}" loading="lazy"
            onclick="event.stopPropagation(); bukaZoomGambarOpsi('${safeUrl}', '${safeLabel}')" />
          <button type="button" class="btn-opt-zoom"
            onclick="event.stopPropagation(); bukaZoomGambarOpsi('${safeUrl}', '${safeLabel}')"
            title="Perbesar gambar opsi">🔍 Perbesar</button>
        </div>`;
      const textHtml = parsed.teks
        ? `<div class="opt-text-caption">${formatPecahanMatematika(parsed.teks)}</div>`
        : '';
      return `<div class="opt-content-wrap">${imgHtml}${textHtml}</div>`;
    }

    function getNamaJenisSoal(jenis) {
      const map = {
        PG: 'Pilihan Ganda',
        MCMA: 'Pilihan Ganda Kompleks (Jawaban Lebih dari Satu)',
        BS: 'Benar / Salah',
        JODOH: 'Menjodohkan',
        ISIAN: 'Isian Singkat',
        URAIAN: 'Uraian'
      };
      return map[jenis] || jenis;
    }

    function isSoalTerjawabLengkap(s) {
      const ans = appState.answers[s.no];
      if (s.jenis === 'PG') return typeof ans === 'string' && ans !== '';
      if (s.jenis === 'MCMA') return Array.isArray(ans) && ans.length > 0;
      if (s.jenis === 'BS') {
        return Array.isArray(ans) && ans.length === s.opsi.length && ans.every(v => v === 'B' || v === 'S');
      }
      if (s.jenis === 'JODOH') {
        return Array.isArray(ans) && ans.length === s.jodohPremis.length && ans.every(v => v && v.trim() !== '');
      }
      return typeof ans === 'string' && ans.trim().length > 0;
    }

    function renderNavigasi() {
      const wrap = document.getElementById('navGridContainer');
      wrap.innerHTML = '';
      appState.exam.soalList.forEach((s, idx) => {
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'nav-num';
        btn.textContent = s.no;

        if (appState.flags[s.no]) btn.classList.add('ragu');
        else if (isSoalTerjawabLengkap(s)) btn.classList.add('answered');

        if (idx === appState.currentIndex) btn.classList.add('current');

        btn.onclick = () => {
          appState.currentIndex = idx;
          simpanLokal();
          renderNavigasi();
          renderSoalAktif();
        };
        wrap.appendChild(btn);
      });
    }

    function buildSoalBodyHtml(s, curAns, opts) {
      const cfg = opts || {};
      const showKey = Boolean(cfg.showKey);
      const prefix = cfg.namePrefix || 'exam';
      const fnPG = cfg.onPG || 'pilihPG';
      const fnMCMA = cfg.onMCMA || 'toggleMCMA';
      const fnBS = cfg.onBS || 'pilihBS';
      const fnJodoh = cfg.onJodoh || 'pilihJodoh';
      const fnTeks = cfg.onTeks || 'isiTeks';

      let html = '';
      if (s.stimulus) {
        html += '<div class="stimulus-box">' + formatPecahanMatematika(s.stimulus) + '</div>';
      }
      if (s.gambarUrl) {
        html += '<img class="soal-img" src="' + escapeHtml(s.gambarUrl) + '" alt="Gambar Soal ' + s.no + '" loading="lazy" />';
      }
      html += '<div class="pertanyaan-text">' + formatPecahanMatematika(s.pertanyaan) + '</div>';

      if (s.jenis === 'PG') {
        const kunciPG = String(s.kunci || '').trim().toUpperCase();
        const hasOptImages = Array.isArray(s.opsi) && s.opsi.some(o => parseKontenOpsi(o.teks).hasImage);
        html += `<div class="opt-list ${hasOptImages ? 'has-opt-images' : ''}">`;
        s.opsi.forEach(o => {
          const isSel = curAns === o.kode;
          const isKey = showKey && kunciPG === o.kode;
          html += `
            <div class="opt-item ${isSel ? 'selected' : ''} ${isKey ? 'preview-key-correct' : ''}" onclick="${fnPG}(${s.no}, '${o.kode}')">
              <div class="opt-key">${o.kode}</div>
              <div style="flex:1; min-width:0;">${renderKontenOpsi(o.teks, 'Opsi ' + o.kode + ' (Soal No. ' + s.no + ')')}</div>
              ${isKey ? '<span class="preview-key-tag">✓ Kunci</span>' : ''}
            </div>`;
        });
        html += '</div>';

      } else if (s.jenis === 'MCMA') {
        const arr = Array.isArray(curAns) ? curAns : [];
        const kunciArr = String(s.kunci || '').toUpperCase().split(',').map(x => x.trim()).filter(Boolean);
        const hasOptImages = Array.isArray(s.opsi) && s.opsi.some(o => parseKontenOpsi(o.teks).hasImage);
        html += '<div style="font-size:0.82rem; color:var(--primary); font-weight:700; margin-bottom:8px;">Pilih lebih dari satu jawaban yang benar:</div>';
        html += `<div class="opt-list ${hasOptImages ? 'has-opt-images' : ''}">`;
        s.opsi.forEach(o => {
          const isSel = arr.includes(o.kode);
          const isKey = showKey && kunciArr.includes(o.kode);
          html += `
            <div class="opt-item ${isSel ? 'selected' : ''} ${isKey ? 'preview-key-correct' : ''}" onclick="${fnMCMA}(${s.no}, '${o.kode}')">
              <div class="opt-key">${isSel ? '✓' : o.kode}</div>
              <div style="flex:1; min-width:0;">${hasOptImages ? '' : '<strong>' + o.kode + '.</strong> '}${renderKontenOpsi(o.teks, 'Opsi ' + o.kode + ' (Soal No. ' + s.no + ')')}</div>
              ${isKey ? '<span class="preview-key-tag">✓ Kunci</span>' : ''}
            </div>`;
        });
        html += '</div>';
        const totalOpsiMcma = Array.isArray(s.opsi) ? s.opsi.length : 0;
        if (totalOpsiMcma > 0 && arr.length >= totalOpsiMcma) {
          html += `
            <div style="margin-top:8px; padding:8px 12px; background:#fef2f2; border:1px solid #fecaca; border-radius:8px; color:#b91c1c; font-size:0.82rem; font-weight:700; display:flex; align-items:center; gap:6px;">
              <span>⚠️</span>
              <span>Peringatan: Memilih semua opsi pada soal ini akan dinilai 0 poin.</span>
            </div>`;
        }

      } else if (s.jenis === 'BS') {
        const arr = Array.isArray(curAns) ? curAns : [];
        const kunciBS = String(s.kunci || '').toUpperCase().split(',').map(x => x.trim());
        html += '<table class="bs-table"><thead><tr><th>Pernyataan</th><th style="width:90px;text-align:center;">Benar</th><th style="width:90px;text-align:center;">Salah</th></tr></thead><tbody>';
        s.opsi.forEach((pernyataan, idx) => {
          const val = arr[idx] || '';
          const kVal = kunciBS[idx] || '';
          const keyHint = (showKey && (kVal === 'B' || kVal === 'S'))
            ? `<div style="margin-top:6px;"><span class="preview-key-tag">Kunci: ${kVal === 'B' ? 'Benar (B)' : 'Salah (S)'}</span></div>`
            : '';
          html += `
            <tr>
              <td>${renderKontenOpsi(pernyataan, 'Pernyataan ' + (idx + 1) + ' (Soal No. ' + s.no + ')')}${keyHint}</td>
              <td style="text-align:center;">
                <label class="bs-choice"><input type="radio" name="${prefix}_bs_${s.no}_${idx}" ${val === 'B' ? 'checked' : ''} onchange="${fnBS}(${s.no}, ${idx}, 'B', ${s.opsi.length})" /> B</label>
              </td>
              <td style="text-align:center;">
                <label class="bs-choice"><input type="radio" name="${prefix}_bs_${s.no}_${idx}" ${val === 'S' ? 'checked' : ''} onchange="${fnBS}(${s.no}, ${idx}, 'S', ${s.opsi.length})" /> S</label>
              </td>
            </tr>`;
        });
        html += '</tbody></table>';

      } else if (s.jenis === 'JODOH') {
        const arr = Array.isArray(curAns) ? curAns : [];
        const pilihanList = cfg.jodohPilihan || s.jodohPilihan || [];
        s.jodohPremis.forEach((premis, idx) => {
          const selectedVal = arr[idx] || '';
          const pickerId = `jodohPicker_${prefix}_${s.no}_${idx}`;
          const triggerContent = selectedVal
            ? `<div style="flex:1; min-width:0;">${renderKontenOpsi(selectedVal, 'Pilihan Pasangan ' + (idx + 1) + ' (Soal No. ' + s.no + ')')}</div>`
            : `<span style="color:var(--muted); font-weight:500;">-- Pilih pasangan yang sesuai --</span>`;

          let menuItemsHtml = `
            <div class="jodoh-picker-option ${selectedVal === '' ? 'selected' : ''}"
              onclick="pilihJodohDariPicker('${prefix}', ${s.no}, ${idx}, -1, ${s.jodohPremis.length})">
              <span style="color:var(--muted); font-size:0.84rem;">-- Kosongkan pilihan --</span>
            </div>`;

          pilihanList.forEach((pil, pilIdx) => {
            const isSel = selectedVal === pil;
            menuItemsHtml += `
              <div class="jodoh-picker-option ${isSel ? 'selected' : ''}"
                onclick="pilihJodohDariPicker('${prefix}', ${s.no}, ${idx}, ${pilIdx}, ${s.jodohPremis.length})">
                <span class="jodoh-premis-num" style="min-width:22px; height:22px; font-size:0.75rem;">${String.fromCharCode(65 + pilIdx)}</span>
                <div style="flex:1; min-width:0;">${renderKontenOpsi(pil, 'Opsi Pasangan ' + String.fromCharCode(65 + pilIdx) + ' (Soal No. ' + s.no + ')')}</div>
              </div>`;
          });

          const kunciPair = (showKey && s.jodohPilihan && s.jodohPilihan[idx])
            ? `<div style="margin-top:6px;"><span class="preview-key-tag">✓ Kunci: ${renderKontenOpsi(s.jodohPilihan[idx], 'Pasangan Kunci ' + (idx + 1))}</span></div>`
            : '';

          html += `
            <div class="jodoh-row">
              <div class="jodoh-premis-card">
                <span class="jodoh-premis-num">${idx + 1}</span>
                <div style="flex:1; min-width:0;">${renderKontenOpsi(premis, 'Pernyataan ' + (idx + 1) + ' (Soal No. ' + s.no + ')')}</div>
              </div>
              <div style="display:flex; flex-direction:column; justify-content:center; min-width:0;">
                <div class="jodoh-picker" id="${pickerId}">
                  <button type="button" class="jodoh-picker-btn ${selectedVal ? 'has-value' : ''}"
                    onclick="event.stopPropagation(); toggleDropdownJodoh('${pickerId}')">
                    ${triggerContent}
                    <span class="jodoh-picker-caret">▾</span>
                  </button>
                  <div class="jodoh-picker-menu" onclick="event.stopPropagation()">
                    ${menuItemsHtml}
                  </div>
                </div>
                ${kunciPair}
              </div>
            </div>`;
        });

      } else if (s.jenis === 'ISIAN' || s.jenis === 'URAIAN') {
        const val = typeof curAns === 'string' ? curAns : '';
        const isIsian = s.jenis === 'ISIAN';
        const editorId = `mathEditor_${prefix}_${s.no}`;
        const activeMapel = String(cfg.mapel || s.mapel || (appState.exam && appState.exam.mapel) || previewState.mapel || '');

        const isMathSubject = /matematika/i.test(activeMapel);
        const isArabicSubject = /pai|agama\s*islam|arab/i.test(activeMapel);
        const isJavaneseSubject = /jawa/i.test(activeMapel);

        let toolbarHtml = '';
        let editorDirAttr = '';
        let editorStyleAttr = '';
        let editorExtraClass = '';
        let placeholderText = isIsian ? 'Tulis jawaban singkat di sini...' : 'Tuliskan jawaban uraian Anda secara lengkap di sini...';
        let helperTipText = '💡 Tips: Periksa kembali ejaan dan kelengkapan jawaban sebelum berpindah ke nomor berikutnya.';

        if (isMathSubject) {
          toolbarHtml = `
            <div class="cbt-math-toolbar">
              <button type="button" class="cbt-math-tool-btn btn-frac-trigger" onmousedown="event.preventDefault()" onclick="bukaBuilderPecahanEditor('${editorId}', 'biasa')">+ Pecahan</button>
              <button type="button" class="cbt-math-tool-btn btn-frac-trigger" onmousedown="event.preventDefault()" onclick="bukaBuilderPecahanEditor('${editorId}', 'campuran')">+ Pecahan Campuran</button>
              <button type="button" class="cbt-math-tool-btn btn-sym" onmousedown="event.preventDefault()" onclick="sisipkanSimbolMathEditor('${editorId}', '+')" title="Tambah (+)">+</button>
              <button type="button" class="cbt-math-tool-btn btn-sym" onmousedown="event.preventDefault()" onclick="sisipkanSimbolMathEditor('${editorId}', '-')" title="Kurang (−)">−</button>
              <button type="button" class="cbt-math-tool-btn btn-sym" onmousedown="event.preventDefault()" onclick="sisipkanSimbolMathEditor('${editorId}', '×')" title="Kali (×)">×</button>
              <button type="button" class="cbt-math-tool-btn btn-sym" onmousedown="event.preventDefault()" onclick="sisipkanSimbolMathEditor('${editorId}', '÷')" title="Bagi (÷)">÷</button>
              <button type="button" class="cbt-math-tool-btn btn-sym" onmousedown="event.preventDefault()" onclick="sisipkanSimbolMathEditor('${editorId}', '=')" title="Sama dengan (=)">=</button>
              <button type="button" class="cbt-math-tool-btn btn-sym" onmousedown="event.preventDefault()" onclick="sisipkanSimbolMathEditor('${editorId}', '²')" title="Pangkat dua (²)">²</button>
              <button type="button" class="cbt-math-tool-btn btn-sym" onmousedown="event.preventDefault()" onclick="sisipkanSimbolMathEditor('${editorId}', '³')" title="Pangkat tiga (³)">³</button>
              <button type="button" class="cbt-math-tool-btn btn-sym" onmousedown="event.preventDefault()" onclick="sisipkanSimbolMathEditor('${editorId}', '√')" title="Akar kuadrat (√)">√</button>
            </div>
            <div class="cbt-frac-builder" id="${editorId}_builder"></div>`;
          placeholderText = isIsian
            ? 'Tulis jawaban di sini... (ketik 1/2 lalu spasi untuk pecahan susun)'
            : 'Tulis penjelasan jawaban di sini... (ketik 2 1/4 lalu spasi untuk pecahan susun)';
          helperTipText = '💡 Tips: Ketik pecahan seperti <code>1/2</code> atau <code>2 1/4</code> lalu tekan <strong>Spasi</strong>, <strong>Enter</strong>, atau tanda <strong>+</strong>, <strong>-</strong>, <strong>=</strong> untuk mengubahnya otomatis menjadi pecahan susun.';
        } else if (isArabicSubject) {
          const hasLatinOnly = val.trim() !== '' && !/[\u0600-\u06FF]/.test(val);
          const initRtl = !hasLatinOnly;
          editorDirAttr = `dir="${initRtl ? 'rtl' : 'ltr'}"`;
          editorStyleAttr = `style="text-align:${initRtl ? 'right' : 'left'};"`;
          toolbarHtml = bangunToolbarArabHtml(editorId, initRtl);
          placeholderText = isIsian ? 'اكتب الإجابة هنا... / Ketik jawaban di sini...' : 'اكتب الإجابة بالتفصيل هنا... / Tuliskan jawaban uraian di sini...';
          helperTipText = '💡 Tips: Gunakan tombol huruf Hijaiyah & Harakat di atas, atau klik tombol <strong>[ Mode Arab: Kanan ke Kiri (RTL) ]</strong> untuk beralih antara tulisan Arab dan Latin.';
        } else if (isJavaneseSubject) {
          editorExtraClass = 'script-javanese';
          toolbarHtml = bangunToolbarJawaHtml(editorId);
          placeholderText = isIsian ? 'ꦠꦸꦭꦶꦱ꧀ꦮꦁꦱꦸꦭꦤ꧀... / Ketik jawaban Aksara Jawa atau Latin...' : 'ꦠꦸꦭꦶꦱ꧀ꦮꦁꦱꦸꦭꦤ꧀ꦗꦁꦏꦼꦥ꧀... / Tuliskan jawaban uraian Aksara Jawa atau Latin...';
          helperTipText = '💡 Tips: Pilih tab <strong>Aksara Nglegena</strong>, <strong>Aksara Pasangan</strong>, atau <strong>Sandhangan &amp; Tanda Baca</strong> untuk menyisipkan Aksara Jawa tepat di posisi kursor.';
        }

        html += `
          <div class="form-group">
            <label>${isIsian ? 'Ketik Jawaban Singkat Anda:' : 'Tuliskan Jawaban Uraian Secara Lengkap:'}</label>
            <div class="cbt-math-editor-wrap">
              ${toolbarHtml}
              <div id="${editorId}"
                class="cbt-math-editor ${isIsian ? 'mode-isian' : 'mode-uraian'} ${editorExtraClass}"
                ${editorDirAttr}
                ${editorStyleAttr}
                contenteditable="true"
                role="textbox"
                aria-multiline="${isIsian ? 'false' : 'true'}"
                data-no-soal="${s.no}"
                data-callback="${fnTeks}"
                data-placeholder="${placeholderText}"
                onkeydown="handleMathEditorKeydown(event, this)"
                oninput="handleMathEditorInput(event, this)"
                onpaste="handleMathEditorPaste(event, this)"
                onkeyup="simpanSeleksiMathEditor('${editorId}')"
                onmouseup="simpanSeleksiMathEditor('${editorId}')"
                onfocus="simpanSeleksiMathEditor('${editorId}')">${renderTextToMathEditorHtml(val)}</div>
            </div>
            <div style="font-size:0.75rem; color:var(--muted); margin-top:4px;">
              ${helperTipText}
            </div>
          </div>`;
      }

      return html;
    }

    function renderSoalAktif() {
      const list = appState.exam.soalList;
      const s = list[appState.currentIndex];
      if (!s) return;

      document.getElementById('soalNoLabel').textContent = 'Soal No. ' + s.no + ' / ' + list.length;
      document.getElementById('soalTypeLabel').textContent = getNamaJenisSoal(s.jenis);
      document.getElementById('chkRagu').checked = Boolean(appState.flags[s.no]);

      document.getElementById('btnPrevSoal').disabled = appState.currentIndex === 0;
      const btnNext = document.getElementById('btnNextSoal');
      if (appState.currentIndex === list.length - 1) {
        btnNext.textContent = 'Selesai & Kumpulkan ✔';
        btnNext.className = 'btn btn-success';
        btnNext.onclick = konfirmasiKumpulkan;
      } else {
        btnNext.textContent = 'Berikutnya →';
        btnNext.className = 'btn btn-primary';
        btnNext.onclick = () => pindahSoal(1);
      }

      const pilihanJodoh = (appState.jodohShuffled && appState.jodohShuffled[s.no]) || s.jodohPilihan || [];
      const soalBodyEl = document.getElementById('soalBodyContainer');
      soalBodyEl.innerHTML = buildSoalBodyHtml(s, appState.answers[s.no], {
        namePrefix: 'exam',
        mapel: appState.exam.mapel,
        jodohPilihan: pilihanJodoh,
        showKey: false,
        onPG: 'pilihPG',
        onMCMA: 'toggleMCMA',
        onBS: 'pilihBS',
        onJodoh: 'pilihJodoh',
        onTeks: 'isiTeks'
      });

      // Sisipkan kotak jejak riwayat jawaban saat Mode Remedial aktif
      const remCtx = appState.remedialContext;
      if (remCtx && remCtx.isRemedial && remCtx.riwayatSoal) {
        const hist = remCtx.riwayatSoal[s.no] || remCtx.riwayatSoal[String(s.no)];
        if (hist) {
          const isBenarPenuh = hist.statusTerakhir === 'BENAR' || hist.pernahBenarPenuh === true;
          const isParsial = !isBenarPenuh && hist.statusTerakhir === 'PARSIAL';

          const rawPrevText = isBenarPenuh
            ? (hist.jawabanBenarAkumulatif || hist.jawabanTerakhir || '-')
            : (hist.jawabanTerakhir || '-');

          const formattedPrevHtml = (!rawPrevText || rawPrevText === '-')
            ? '<em>(Tidak dijawab)</em>'
            : `<span style="font-weight:800;">${renderKontenOpsi(rawPrevText, 'Jawaban Sebelumnya Soal No. ' + s.no)}</span>`;

          let boxBg = '#fef2f2';
          let boxBorder = '#fca5a5';
          let boxColor = '#991b1b';
          let msgHtml = `✖ Jawabanmu sebelumnya: ${formattedPrevHtml} (Belum Tepat). Silakan baca ulang soal dan pilih/tulis jawaban yang benar.`;

          if (isBenarPenuh) {
            boxBg = '#ecfdf5';
            boxBorder = '#6ee7b7';
            boxColor = '#065f46';
            msgHtml = `✔ Jawabanmu sebelumnya: ${formattedPrevHtml} (Sudah Benar Penuh). Kamu bisa memilih/mengisi jawaban ini kembali.`;
          } else if (isParsial) {
            boxBg = '#fff7ed';
            boxBorder = '#fdba74';
            boxColor = '#9a3412';
            msgHtml = `⚠ Jawabanmu sebelumnya: ${formattedPrevHtml} — Benar Sebagian (Poin Parsial). Periksa kembali dan lengkapi bagian yang masih kurang tepat.`;
          }

          const infoBoxHtml = `
            <div class="remedial-history-box" style="margin:0 0 12px; padding:10px 14px; border-radius:10px; background:${boxBg}; border:1.5px solid ${boxBorder}; color:${boxColor}; font-size:0.86rem; line-height:1.5;">
              ${msgHtml}
            </div>`;

          const pertanyaanEl = soalBodyEl.querySelector('.pertanyaan-text');
          if (pertanyaanEl) {
            pertanyaanEl.insertAdjacentHTML('beforebegin', infoBoxHtml);
          } else {
            soalBodyEl.insertAdjacentHTML('afterbegin', infoBoxHtml);
          }
        }
      }

      renderMatematikaContainer(soalBodyEl);
    }

    function pilihPG(noSoal, kode) {
      appState.answers[noSoal] = kode;
      renderSoalAktif();
      renderNavigasi();
      jadwalkanDraftCloud();
    }

    function toggleMCMA(noSoal, kode) {
      const cur = Array.isArray(appState.answers[noSoal]) ? appState.answers[noSoal].slice() : [];
      const idx = cur.indexOf(kode);
      if (idx >= 0) cur.splice(idx, 1);
      else cur.push(kode);
      cur.sort();
      appState.answers[noSoal] = cur;
      renderSoalAktif();
      renderNavigasi();
      jadwalkanDraftCloud();
    }

    function pilihBS(noSoal, rowIdx, val, totalRows) {
      const cur = Array.isArray(appState.answers[noSoal]) ? appState.answers[noSoal].slice() : new Array(totalRows).fill('');
      cur[rowIdx] = val;
      appState.answers[noSoal] = cur;
      renderNavigasi();
      jadwalkanDraftCloud();
    }

    function tutupSemuaDropdownJodoh() {
      document.querySelectorAll('.jodoh-picker.open').forEach(el => el.classList.remove('open'));
    }

    function toggleDropdownJodoh(pickerId) {
      const target = document.getElementById(pickerId);
      if (!target) return;
      const wasOpen = target.classList.contains('open');
      tutupSemuaDropdownJodoh();
      if (!wasOpen) target.classList.add('open');
    }

    document.addEventListener('click', () => {
      tutupSemuaDropdownJodoh();
    });

    function pilihJodohDariPicker(prefix, noSoal, rowIdx, pilIdx, totalRows) {
      tutupSemuaDropdownJodoh();
      if (prefix === 'preview') {
        const soalObj = previewState.soalList.find(x => x.no === noSoal);
        const list = (previewState.jodohShuffled && previewState.jodohShuffled[noSoal]) || (soalObj && soalObj.jodohPilihan) || [];
        const val = pilIdx >= 0 ? (list[pilIdx] || '') : '';
        previewPilihJodoh(noSoal, rowIdx, val, totalRows);
      } else {
        const soalObj = appState.exam && appState.exam.soalList.find(x => x.no === noSoal);
        const list = (appState.jodohShuffled && appState.jodohShuffled[noSoal]) || (soalObj && soalObj.jodohPilihan) || [];
        const val = pilIdx >= 0 ? (list[pilIdx] || '') : '';
        pilihJodoh(noSoal, rowIdx, val, totalRows);
      }
    }

    function pilihJodoh(noSoal, rowIdx, val, totalRows) {
      const cur = Array.isArray(appState.answers[noSoal]) ? appState.answers[noSoal].slice() : new Array(totalRows).fill('');
      cur[rowIdx] = val;
      appState.answers[noSoal] = cur;
      renderSoalAktif();
      renderNavigasi();
      jadwalkanDraftCloud();
    }

    function isiTeks(noSoal, val) {
      appState.answers[noSoal] = val;
      renderNavigasi();
      jadwalkanDraftCloud();
    }

    // =========================================================
    // HELPER AUTO-FRACTION INLINE, SERIALISASI & TOOLBAR MATH
    // =========================================================
    const mathEditorSelectionMap = {};

    function buatElemenPecahanEditor(fracText) {
      const clean = String(fracText || '').trim();
      const mixedMatch = clean.match(/^(\d+)\s+(\d+)\s*\/\s*(\d+)$/);
      if (mixedMatch) {
        const whole = mixedMatch[1];
        const num = mixedMatch[2];
        const den = mixedMatch[3];
        const canonical = `${whole} ${num}/${den}`;

        const wrap = document.createElement('span');
        wrap.className = 'math-mixed cbt-frac-chip';
        wrap.setAttribute('contenteditable', 'false');
        wrap.setAttribute('data-fraction', canonical);

        const wholeSpan = document.createElement('span');
        wholeSpan.className = 'math-whole';
        wholeSpan.textContent = whole;

        const fracSpan = document.createElement('span');
        fracSpan.className = 'math-frac';

        const numSpan = document.createElement('span');
        numSpan.className = 'math-num';
        numSpan.textContent = num;

        const denSpan = document.createElement('span');
        denSpan.className = 'math-den';
        denSpan.textContent = den;

        fracSpan.appendChild(numSpan);
        fracSpan.appendChild(denSpan);
        wrap.appendChild(wholeSpan);
        wrap.appendChild(fracSpan);
        return wrap;
      }

      const simpleMatch = clean.match(/^(\d+)\s*\/\s*(\d+)$/);
      const num = simpleMatch ? simpleMatch[1] : clean;
      const den = simpleMatch ? simpleMatch[2] : '1';
      const canonical = `${num}/${den}`;

      const fracSpan = document.createElement('span');
      fracSpan.className = 'math-frac cbt-frac-chip';
      fracSpan.setAttribute('contenteditable', 'false');
      fracSpan.setAttribute('data-fraction', canonical);

      const numSpan = document.createElement('span');
      numSpan.className = 'math-num';
      numSpan.textContent = num;

      const denSpan = document.createElement('span');
      denSpan.className = 'math-den';
      denSpan.textContent = den;

      fracSpan.appendChild(numSpan);
      fracSpan.appendChild(denSpan);
      return fracSpan;
    }

    function renderTextToMathEditorHtml(rawText) {
      const raw = String(rawText ?? '');
      if (!raw) return '';

      const protectedTokens = [];
      const pushToken = (htmlSnippet) => {
        const idx = protectedTokens.length;
        protectedTokens.push(htmlSnippet);
        return '\uE000ED_' + idx + '\uE001';
      };

      // Lindungi URL, format tanggal (17/08/1945), dan tahun ajaran (2026/2027) agar tidak terkonversi
      const shieldRegex = /(\b(?:https?:\/\/|www\.)[^\s<>"']+|\b(?:\d{1,2}\/\d{1,2}\/\d{2,4}|\d{4}\/\d{1,2}\/\d{1,2}|\d{4}\/\d{4})\b)/gi;
      const shielded = raw.replace(shieldRegex, (m) => pushToken(escapeHtml(m)));

      let safeHtml = escapeHtml(shielded);

      // Pecahan campuran (2 1/4) -> chip pecahan susun dengan data-fraction
      safeHtml = safeHtml.replace(/(^|[^\d\/\w.,-])(\d+)[ \t\u00A0]+(\d+)\s*\/\s*(\d+)(?=$|[^\d\/\w])/g, (full, prefix, whole, num, den) => {
        if (Number(den) === 0) return full;
        const canonical = `${whole} ${num}/${den}`;
        const chip =
          `<span class="math-mixed cbt-frac-chip" contenteditable="false" data-fraction="${canonical}">` +
            `<span class="math-whole">${whole}</span>` +
            `<span class="math-frac"><span class="math-num">${num}</span><span class="math-den">${den}</span></span>` +
          `</span>`;
        return prefix + pushToken(chip);
      });

      // Pecahan biasa (1/2) -> chip pecahan susun dengan data-fraction
      safeHtml = safeHtml.replace(/(^|[^\d\/\w.,-])(\d+)\s*\/\s*(\d+)(?=$|[^\d\/\w])/g, (full, prefix, num, den) => {
        if (Number(den) === 0) return full;
        const canonical = `${num}/${den}`;
        const chip =
          `<span class="math-frac cbt-frac-chip" contenteditable="false" data-fraction="${canonical}">` +
            `<span class="math-num">${num}</span><span class="math-den">${den}</span>` +
          `</span>`;
        return prefix + pushToken(chip);
      });

      return safeHtml.replace(/\uE000ED_(\d+)\uE001/g, (_, idx) => protectedTokens[Number(idx)] || '');
    }

    function serializeMathEditorToText(editorEl) {
      if (!editorEl) return '';

      function walkNodes(node) {
        if (!node) return '';
        if (node.nodeType === Node.TEXT_NODE) {
          return node.nodeValue.replace(/\u00A0/g, ' ');
        }
        if (node.nodeType !== Node.ELEMENT_NODE) return '';

        if (node.hasAttribute('data-fraction')) {
          return node.getAttribute('data-fraction') || '';
        }
        if (node.tagName === 'BR') {
          return '\n';
        }

        const isBlock = node !== editorEl && (node.tagName === 'DIV' || node.tagName === 'P');
        let inner = '';
        node.childNodes.forEach(child => {
          inner += walkNodes(child);
        });
        return isBlock ? ('\n' + inner) : inner;
      }

      const raw = walkNodes(editorEl)
        .replace(/\r\n/g, '\n')
        .replace(/\n{3,}/g, '\n\n')
        .trim();
      return typeof raw.normalize === 'function' ? raw.normalize('NFC') : raw;
    }

    function syncMathEditorValue(editorEl) {
      if (!editorEl) return;
      const noSoal = Number(editorEl.getAttribute('data-no-soal') || 0);
      const cbName = editorEl.getAttribute('data-callback') || 'isiTeks';
      const cleanVal = serializeMathEditorToText(editorEl);

      if (typeof window[cbName] === 'function') {
        window[cbName](noSoal, cleanVal);
      } else {
        isiTeks(noSoal, cleanVal);
      }
    }

    function simpanSeleksiMathEditor(editorId) {
      const editorEl = document.getElementById(editorId);
      const sel = window.getSelection();
      if (!editorEl || !sel || sel.rangeCount === 0) return;
      const range = sel.getRangeAt(0);
      if (editorEl.contains(range.commonAncestorContainer)) {
        mathEditorSelectionMap[editorId] = range.cloneRange();
      }
    }

    function pulihkanSeleksiMathEditor(editorEl) {
      const editorId = editorEl.id;
      editorEl.focus();
      const sel = window.getSelection();
      if (!sel) return null;

      const saved = mathEditorSelectionMap[editorId];
      if (saved && editorEl.contains(saved.commonAncestorContainer)) {
        sel.removeAllRanges();
        sel.addRange(saved);
        return saved;
      }

      const range = document.createRange();
      range.selectNodeContents(editorEl);
      range.collapse(false);
      sel.removeAllRanges();
      sel.addRange(range);
      return range;
    }

    function extractTrailingFraction(textBefore) {
      if (!textBefore) return null;

      // 1. Cek pola pecahan campuran di akhir teks sebelum kursor (misal: "2 1/4")
      const mixedMatch = textBefore.match(/(^|[^\d\/\w.,-])(\d+)[ \t\u00A0]+(\d+)\s*\/\s*(\d+)$/);
      if (mixedMatch) {
        const prefix = mixedMatch[1] || '';
        const whole = mixedMatch[2];
        const num = mixedMatch[3];
        const den = mixedMatch[4];
        if (Number(den) !== 0) {
          return {
            index: mixedMatch.index + prefix.length,
            canonical: `${whole} ${num}/${den}`
          };
        }
      }

      // 2. Cek pola pecahan biasa di akhir teks sebelum kursor (misal: "1/2")
      const simpleMatch = textBefore.match(/(^|[^\d\/\w.,-])(\d+)\s*\/\s*(\d+)$/);
      if (simpleMatch) {
        const prefix = simpleMatch[1] || '';
        const num = simpleMatch[2];
        const den = simpleMatch[3];
        // Kecualikan tahun ajaran 4 digit (2026/2027) & penyebut 0
        if (Number(den) !== 0 && !(num.length === 4 && den.length === 4)) {
          return {
            index: simpleMatch.index + prefix.length,
            canonical: `${num}/${den}`
          };
        }
      }

      return null;
    }

    function gantiPecahanDiTextNode(editorEl, textNode, fracInfo, afterFractionText, triggerChar) {
      const parent = textNode.parentNode;
      if (!parent) return;

      const keepBefore = textNode.nodeValue.slice(0, fracInfo.index);
      const fracEl = buatElemenPecahanEditor(fracInfo.canonical);

      if (keepBefore) {
        textNode.nodeValue = keepBefore;
        parent.insertBefore(fracEl, textNode.nextSibling);
      } else {
        parent.insertBefore(fracEl, textNode);
        parent.removeChild(textNode);
      }

      const sel = window.getSelection();
      const newRange = document.createRange();

      if (triggerChar === '\n') {
        const brEl = document.createElement('br');
        parent.insertBefore(brEl, fracEl.nextSibling);

        if (afterFractionText) {
          const afterNode = document.createTextNode(afterFractionText);
          parent.insertBefore(afterNode, brEl.nextSibling);
          newRange.setStart(afterNode, 0);
        } else {
          const extraBr = document.createElement('br');
          parent.insertBefore(extraBr, brEl.nextSibling);
          newRange.setStartAfter(brEl);
        }
        newRange.collapse(true);
      } else {
        const charToInsert = triggerChar === ' '
          ? (afterFractionText && !/^\s/.test(afterFractionText) ? ' ' : '\u00A0')
          : triggerChar;
        const afterNode = document.createTextNode(charToInsert + (afterFractionText || ''));
        parent.insertBefore(afterNode, fracEl.nextSibling);
        newRange.setStart(afterNode, 1);
        newRange.collapse(true);
      }

      if (sel) {
        sel.removeAllRanges();
        sel.addRange(newRange);
      }
      simpanSeleksiMathEditor(editorEl.id);
      syncMathEditorValue(editorEl);
    }

    function handleMathEditorKeydown(event, editorEl) {
      const triggerKeys = [' ', 'Enter', '+', '-', '='];
      if (!triggerKeys.includes(event.key)) return;

      const sel = window.getSelection();
      if (!sel || sel.rangeCount === 0 || !sel.isCollapsed) return;

      const range = sel.getRangeAt(0);
      const container = range.startContainer;
      if (container.nodeType !== Node.TEXT_NODE) return;

      const offset = range.startOffset;
      const beforeText = container.nodeValue.slice(0, offset);
      const afterText = container.nodeValue.slice(offset);

      // Cegah konversi jika teks setelah kursor diawali '/' (bagian dari format tanggal 17/08/1945)
      if (/^\s*\//.test(afterText)) return;

      const fracInfo = extractTrailingFraction(beforeText);
      if (!fracInfo) return;

      event.preventDefault();
      const triggerChar = event.key === 'Enter' ? '\n' : event.key;
      gantiPecahanDiTextNode(editorEl, container, fracInfo, afterText, triggerChar);
    }

    function handleMathEditorInput(event, editorEl) {
      // Fallback untuk keyboard virtual Android/iOS ketika keydown mengirim key='Unidentified'
      const sel = window.getSelection();
      if (sel && sel.rangeCount > 0 && sel.isCollapsed) {
        const range = sel.getRangeAt(0);
        const container = range.startContainer;

        if (container.nodeType === Node.TEXT_NODE) {
          const offset = range.startOffset;
          const beforeText = container.nodeValue.slice(0, offset);
          const afterText = container.nodeValue.slice(offset);

          const trigMatch = beforeText.match(/([ \u00A0+\-=])$/);
          if (trigMatch && !/^\s*\//.test(afterText)) {
            const rawTrig = trigMatch[1] === '\u00A0' ? ' ' : trigMatch[1];
            const candidateBefore = beforeText.slice(0, -1);
            const fracInfo = extractTrailingFraction(candidateBefore);
            if (fracInfo) {
              gantiPecahanDiTextNode(editorEl, container, fracInfo, afterText, rawTrig);
              return;
            }
          }
        }
      }

      simpanSeleksiMathEditor(editorEl.id);
      syncMathEditorValue(editorEl);
    }

    function handleMathEditorPaste(event, editorEl) {
      event.preventDefault();
      const plainText = (event.clipboardData || window.clipboardData).getData('text/plain') || '';
      if (!plainText) return;

      const range = pulihkanSeleksiMathEditor(editorEl);
      if (!range) return;

      range.deleteContents();
      const temp = document.createElement('div');
      temp.innerHTML = renderTextToMathEditorHtml(plainText);

      const frag = document.createDocumentFragment();
      let lastNode = null;
      while (temp.firstChild) {
        lastNode = frag.appendChild(temp.firstChild);
      }
      range.insertNode(frag);

      if (lastNode) {
        const sel = window.getSelection();
        const afterRange = document.createRange();
        afterRange.setStartAfter(lastNode);
        afterRange.collapse(true);
        if (sel) {
          sel.removeAllRanges();
          sel.addRange(afterRange);
        }
      }

      simpanSeleksiMathEditor(editorEl.id);
      syncMathEditorValue(editorEl);
    }

    function sisipkanSimbolMathEditor(editorId, symbol) {
      sisipkanKarakterScriptEditor(editorId, symbol, false);
    }

    function sisipkanKarakterScriptEditor(editorId, charStr, forceRtl) {
      const editorEl = document.getElementById(editorId);
      if (!editorEl) return;

      if (forceRtl && editorEl.getAttribute('dir') !== 'rtl') {
        setArahTeksArab(editorId, true);
      }

      const range = pulihkanSeleksiMathEditor(editorEl);
      if (!range) return;

      range.deleteContents();
      const sel = window.getSelection();
      const afterRange = document.createRange();

      // Sisipkan langsung ke dalam textNode aktif agar Harakat Arab & Sandhangan Jawa menyatu sempurna
      if (range.startContainer && range.startContainer.nodeType === Node.TEXT_NODE) {
        const tNode = range.startContainer;
        const pos = range.startOffset;
        tNode.insertData(pos, charStr);
        afterRange.setStart(tNode, pos + charStr.length);
      } else {
        const textNode = document.createTextNode(charStr);
        range.insertNode(textNode);
        afterRange.setStart(textNode, textNode.nodeValue.length);
      }

      afterRange.collapse(true);
      if (sel) {
        sel.removeAllRanges();
        sel.addRange(afterRange);
      }

      simpanSeleksiMathEditor(editorId);
      syncMathEditorValue(editorEl);
    }

    function hapusKarakterScriptEditor(editorId) {
      const editorEl = document.getElementById(editorId);
      if (!editorEl) return;

      const range = pulihkanSeleksiMathEditor(editorEl);
      if (!range) return;

      const sel = window.getSelection();
      if (!range.collapsed) {
        range.deleteContents();
        simpanSeleksiMathEditor(editorId);
        syncMathEditorValue(editorEl);
        return;
      }

      const container = range.startContainer;
      const offset = range.startOffset;

      if (container.nodeType === Node.TEXT_NODE && offset > 0) {
        const beforeStr = container.nodeValue.slice(0, offset);
        const codePoints = Array.from(beforeStr);
        const lastCp = codePoints.pop() || '';
        const newOffset = offset - lastCp.length;
        container.deleteData(newOffset, lastCp.length);

        const newRange = document.createRange();
        newRange.setStart(container, newOffset);
        newRange.collapse(true);
        if (sel) {
          sel.removeAllRanges();
          sel.addRange(newRange);
        }
      } else {
        try { document.execCommand('delete', false, null); } catch (e) {}
      }

      simpanSeleksiMathEditor(editorId);
      syncMathEditorValue(editorEl);
    }

    function setArahTeksArab(editorId, isRtl) {
      const editorEl = document.getElementById(editorId);
      const toggleBtn = document.getElementById(editorId + '_rtlToggle');
      if (editorEl) {
        editorEl.setAttribute('dir', isRtl ? 'rtl' : 'ltr');
        editorEl.style.textAlign = isRtl ? 'right' : 'left';
      }
      if (toggleBtn) {
        toggleBtn.classList.toggle('is-rtl', isRtl);
        toggleBtn.textContent = isRtl
          ? '⇄ Mode Arab: Kanan ke Kiri (RTL)'
          : '⇄ Mode Latin: Kiri ke Kanan (LTR)';
      }
    }

    function toggleArahTeksArab(editorId) {
      const editorEl = document.getElementById(editorId);
      if (!editorEl) return;
      const nextRtl = editorEl.getAttribute('dir') !== 'rtl';
      setArahTeksArab(editorId, nextRtl);
      pulihkanSeleksiMathEditor(editorEl);
    }

    function toggleLipatToolbarScript(editorId) {
      const bodyEl = document.getElementById(editorId + '_kbBody');
      const btnEl = document.getElementById(editorId + '_collapseBtn');
      if (!bodyEl || !btnEl) return;
      const isCollapsed = bodyEl.classList.toggle('collapsed');
      btnEl.textContent = isCollapsed ? '▸ Tampilkan Keyboard' : '▾ Lipat';
    }

    function switchTabJawaEditor(editorId, tabName) {
      const tabs = ['nglegena', 'pasangan', 'sandhangan'];
      const activeTab = tabs.includes(tabName) ? tabName : 'nglegena';

      tabs.forEach(name => {
        const panelEl = document.getElementById(editorId + '_jv_' + name);
        const btnEl = document.getElementById(editorId + '_tab_' + name);
        const isCurrent = name === activeTab;
        if (panelEl) panelEl.style.display = isCurrent ? 'grid' : 'none';
        if (btnEl) btnEl.classList.toggle('active', isCurrent);
      });
    }

    function bangunToolbarArabHtml(editorId, initRtl) {
      const hijaiyahList = [
        'ا', 'ب', 'ت', 'ث', 'ج', 'ح', 'خ', 'د', 'ذ', 'ر', 'ز', 'س', 'ش', 'ص',
        'ض', 'ط', 'ظ', 'ع', 'غ', 'ف', 'ق', 'ك', 'ل', 'م', 'ن', 'ه', 'و', 'ي',
        'ة', 'ى', 'ء', 'أ', 'إ', 'آ', 'ؤ', 'ئ', 'لا'
      ];
      const harakatList = [
        { char: '\u064E', label: '◌َ', title: 'Fathah' },
        { char: '\u0650', label: '◌ِ', title: 'Kasrah' },
        { char: '\u064F', label: '◌ُ', title: 'Dhammah' },
        { char: '\u064B', label: '◌ً', title: 'Fathatain' },
        { char: '\u064D', label: '◌ٍ', title: 'Kasratain' },
        { char: '\u064C', label: '◌ٌ', title: 'Dhammatain' },
        { char: '\u0652', label: '◌ْ', title: 'Sukun' },
        { char: '\u0651', label: '◌ّ', title: 'Tasydid' }
      ];

      const hurufBtns = hijaiyahList.map(ch =>
        `<button type="button" class="cbt-key-ar" onmousedown="event.preventDefault()" onclick="sisipkanKarakterScriptEditor('${editorId}', '${ch}', true)">${ch}</button>`
      ).join('');

      const harakatBtns = harakatList.map(h =>
        `<button type="button" class="cbt-key-ar key-harakat" title="${h.title}" onmousedown="event.preventDefault()" onclick="sisipkanKarakterScriptEditor('${editorId}', '${h.char}', true)">${h.label}</button>`
      ).join('');

      return `
        <div class="cbt-script-toolbar">
          <div class="cbt-script-bar-head">
            <div class="cbt-script-bar-left">
              <button type="button" id="${editorId}_rtlToggle" class="cbt-rtl-toggle-btn ${initRtl ? 'is-rtl' : ''}" onmousedown="event.preventDefault()" onclick="toggleArahTeksArab('${editorId}')">
                ${initRtl ? '⇄ Mode Arab: Kanan ke Kiri (RTL)' : '⇄ Mode Latin: Kiri ke Kanan (LTR)'}
              </button>
            </div>
            <div class="cbt-script-bar-right">
              <button type="button" class="cbt-script-action-btn" onmousedown="event.preventDefault()" onclick="sisipkanKarakterScriptEditor('${editorId}', ' ', false)">␣ Spasi</button>
              <button type="button" class="cbt-script-action-btn btn-bksp" onmousedown="event.preventDefault()" onclick="hapusKarakterScriptEditor('${editorId}')">⌫ Hapus</button>
              <button type="button" id="${editorId}_collapseBtn" class="cbt-script-action-btn" onmousedown="event.preventDefault()" onclick="toggleLipatToolbarScript('${editorId}')">▾ Lipat</button>
            </div>
          </div>
          <div id="${editorId}_kbBody" class="cbt-script-keyboard-body">
            <div class="cbt-arabic-grid">${hurufBtns}</div>
            <div class="cbt-arabic-harakat-row">
              <span style="font-size:0.72rem; font-weight:800; color:#92400e; margin-left:4px;">Harakat:</span>
              ${harakatBtns}
            </div>
          </div>
        </div>`;
    }

    function bangunToolbarJawaHtml(editorId) {
      // 20 Aksara Nglegena (Urutan Hanacaraka 5x4)
      const nglegenaList = [
        '\uA9B2', '\uA9A4', '\uA995', '\uA9AB', '\uA98F', // ꦲ ꦤ ꦕ ꦫ ꦏ
        '\uA9A2', '\uA9A0', '\uA9B1', '\uA9AE', '\uA9AD', // ꦢ ꦠ ꦱ ꦮ ꦭ
        '\uA9A5', '\uA99D', '\uA997', '\uA9AA', '\uA99A', // ꦥ ꦝ ꦗ ꦪ ꦚ
        '\uA9A9', '\uA992', '\uA9A7', '\uA99B', '\uA994'  // ꦩ ꦒ ꦧ ꦛ ꦔ
      ];

      // 20 Aksara Pasangan: menyisipkan Pangkon (\uA9C0) + Aksara Dasar
      // Pratinjau memakai penyangga lingkaran bertitik (\u25CC) dalam satu run teks utuh agar mesin OpenType Noto Sans Javanese merender bentuk pasangan asli
      const pasanganList = nglegenaList.map(konsonan => ({
        insert: '\uA9C0' + konsonan,
        preview: '\u25CC\uA9C0' + konsonan
      }));

      // Sandhangan & Tanda Baca Aksara Jawa (tanpa label Latin)
      const sandhanganList = [
        { insert: '\uA9B6', preview: '\u25CC\uA9B6' },         // Wulu (◌ꦶ)
        { insert: '\uA9B8', preview: '\u25CC\uA9B8' },         // Suku (◌ꦸ)
        { insert: '\uA9BA', preview: '\uA9BA\u25CC' },         // Taling (ꦺ◌)
        { insert: '\uA9BC', preview: '\u25CC\uA9BC' },         // Pepet (◌ꦼ)
        { insert: '\uA9BA\uA9B4', preview: '\uA9BA\u25CC\uA9B4' }, // Taling Tarung (ꦺ◌ꦴ)
        { insert: '\uA982', preview: '\u25CC\uA982' },         // Layar (◌ꦂ)
        { insert: '\uA983', preview: '\u25CC\uA983' },         // Wignyan (◌ꦃ)
        { insert: '\uA981', preview: '\u25CC\uA981' },         // Cecak (◌ꦁ)
        { insert: '\uA9C0', preview: '\u25CC\uA9C0' },         // Pangkon (◌꧀)
        { insert: '\uA9CB', preview: '\uA9CB' },               // Adeg-adeg (꧋)
        { insert: '\uA9C9', preview: '\uA9C9' }                // Pada Lungsi (꧉)
      ];

      const nglegenaBtns = nglegenaList.map(glyph =>
        `<button type="button" class="cbt-key-jv" onmousedown="event.preventDefault()" onclick="sisipkanKarakterScriptEditor('${editorId}', '${glyph}', false)">
          <span class="jv-glyph">${glyph}</span>
        </button>`
      ).join('');

      const pasanganBtns = pasanganList.map(item =>
        `<button type="button" class="cbt-key-jv" onmousedown="event.preventDefault()" onclick="sisipkanKarakterScriptEditor('${editorId}', '${item.insert}', false)">
          <span class="jv-glyph">${item.preview}</span>
        </button>`
      ).join('');

      const sandhanganBtns = sandhanganList.map(item =>
        `<button type="button" class="cbt-key-jv" onmousedown="event.preventDefault()" onclick="sisipkanKarakterScriptEditor('${editorId}', '${item.insert}', false)">
          <span class="jv-glyph">${item.preview}</span>
        </button>`
      ).join('');

      return `
        <div class="cbt-script-toolbar">
          <div class="cbt-script-bar-head">
            <div class="cbt-script-bar-left">
              <button type="button" id="${editorId}_tab_nglegena" class="cbt-script-tab-btn active" onmousedown="event.preventDefault()" onclick="switchTabJawaEditor('${editorId}', 'nglegena')">Aksara Nglegena</button>
              <button type="button" id="${editorId}_tab_pasangan" class="cbt-script-tab-btn" onmousedown="event.preventDefault()" onclick="switchTabJawaEditor('${editorId}', 'pasangan')">Aksara Pasangan</button>
              <button type="button" id="${editorId}_tab_sandhangan" class="cbt-script-tab-btn" onmousedown="event.preventDefault()" onclick="switchTabJawaEditor('${editorId}', 'sandhangan')">Sandhangan &amp; Tanda Baca</button>
            </div>
            <div class="cbt-script-bar-right">
              <button type="button" class="cbt-script-action-btn" onmousedown="event.preventDefault()" onclick="sisipkanKarakterScriptEditor('${editorId}', ' ', false)">␣ Spasi</button>
              <button type="button" class="cbt-script-action-btn btn-bksp" onmousedown="event.preventDefault()" onclick="hapusKarakterScriptEditor('${editorId}')">⌫ Hapus</button>
              <button type="button" id="${editorId}_collapseBtn" class="cbt-script-action-btn" onmousedown="event.preventDefault()" onclick="toggleLipatToolbarScript('${editorId}')">▾ Lipat</button>
            </div>
          </div>
          <div id="${editorId}_kbBody" class="cbt-script-keyboard-body">
            <div id="${editorId}_jv_nglegena" class="cbt-javanese-grid">${nglegenaBtns}</div>
            <div id="${editorId}_jv_pasangan" class="cbt-javanese-grid" style="display:none;">${pasanganBtns}</div>
            <div id="${editorId}_jv_sandhangan" class="cbt-javanese-sandhangan-grid" style="display:none;">${sandhanganBtns}</div>
          </div>
        </div>`;
    }

    function bukaBuilderPecahanEditor(editorId, mode) {
      simpanSeleksiMathEditor(editorId);
      const builderEl = document.getElementById(editorId + '_builder');
      if (!builderEl) return;

      const isCampuran = mode === 'campuran';
      builderEl.innerHTML = `
        <strong style="color:var(--primary-dark);">${isCampuran ? 'Pecahan Campuran:' : 'Pecahan Biasa:'}</strong>
        <div class="cbt-frac-inputs">
          ${isCampuran ? `<input type="number" inputmode="numeric" id="${editorId}_whole" class="cbt-frac-num-input" placeholder="Bulat" aria-label="Bilangan Bulat" onkeydown="if(event.key==='Enter'){event.preventDefault();konfirmasiSisipkanPecahanBuilder('${editorId}','${mode}');}" />` : ''}
          <div class="cbt-frac-stack-inputs">
            <input type="number" inputmode="numeric" id="${editorId}_num" class="cbt-frac-num-input" placeholder="Pembilang" aria-label="Pembilang" onkeydown="if(event.key==='Enter'){event.preventDefault();konfirmasiSisipkanPecahanBuilder('${editorId}','${mode}');}" />
            <div class="cbt-frac-stack-line"></div>
            <input type="number" inputmode="numeric" id="${editorId}_den" class="cbt-frac-num-input" placeholder="Penyebut" aria-label="Penyebut" onkeydown="if(event.key==='Enter'){event.preventDefault();konfirmasiSisipkanPecahanBuilder('${editorId}','${mode}');}" />
          </div>
        </div>
        <button type="button" class="btn btn-primary btn-sm" onclick="konfirmasiSisipkanPecahanBuilder('${editorId}', '${mode}')">Sisipkan</button>
        <button type="button" class="btn btn-outline btn-sm" onclick="tutupBuilderPecahanEditor('${editorId}')">Batal</button>
      `;
      builderEl.classList.add('open');

      const firstInput = document.getElementById(isCampuran ? `${editorId}_whole` : `${editorId}_num`);
      if (firstInput) setTimeout(() => firstInput.focus(), 30);
    }

    function tutupBuilderPecahanEditor(editorId) {
      const builderEl = document.getElementById(editorId + '_builder');
      if (builderEl) {
        builderEl.classList.remove('open');
        builderEl.innerHTML = '';
      }
    }

    function konfirmasiSisipkanPecahanBuilder(editorId, mode) {
      const editorEl = document.getElementById(editorId);
      if (!editorEl) return;

      const isCampuran = mode === 'campuran';
      const wholeVal = isCampuran ? String(document.getElementById(`${editorId}_whole`).value || '').trim() : '';
      const numVal = String(document.getElementById(`${editorId}_num`).value || '').trim();
      const denVal = String(document.getElementById(`${editorId}_den`).value || '').trim();

      if ((isCampuran && !/^\d+$/.test(wholeVal)) || !/^\d+$/.test(numVal) || !/^\d+$/.test(denVal) || Number(denVal) === 0) {
        bukaDialogCbt({
          type: 'warning',
          title: 'Angka Pecahan Belum Lengkap',
          message: 'Pastikan bilangan bulat (jika pecahan campuran), pembilang, dan penyebut terisi angka dengan penyebut tidak sama dengan 0.',
          confirmText: 'Perbaiki'
        });
        return;
      }

      const canonical = isCampuran ? `${wholeVal} ${numVal}/${denVal}` : `${numVal}/${denVal}`;
      tutupBuilderPecahanEditor(editorId);

      const range = pulihkanSeleksiMathEditor(editorEl);
      if (!range) return;

      range.deleteContents();
      const fracEl = buatElemenPecahanEditor(canonical);
      const spaceNode = document.createTextNode('\u00A0');

      range.insertNode(spaceNode);
      range.insertNode(fracEl);

      const sel = window.getSelection();
      const afterRange = document.createRange();
      afterRange.setStart(spaceNode, 1);
      afterRange.collapse(true);
      if (sel) {
        sel.removeAllRanges();
        sel.addRange(afterRange);
      }

      simpanSeleksiMathEditor(editorId);
      syncMathEditorValue(editorEl);
    }

    function toggleRaguAktif() {
      const s = appState.exam.soalList[appState.currentIndex];
      appState.flags[s.no] = document.getElementById('chkRagu').checked;
      simpanLokal();
      renderNavigasi();
      jadwalkanDraftCloud();
    }

    function pindahSoal(delta) {
      const next = appState.currentIndex + delta;
      if (next >= 0 && next < appState.exam.soalList.length) {
        appState.currentIndex = next;
        simpanLokal();
        renderNavigasi();
        renderSoalAktif();
      }
    }

    function toggleAbkFont() {
      document.body.classList.toggle('abk-mode');
    }

    function bacakanSoalAktif() {
      // Nonaktifkan pembacaan suara selama sesi ujian siswa berlangsung jika bukan siswa ABK
      if (appState.phase === 'IN_PROGRESS' && !isSiswaAbkAktif()) {
        if ('speechSynthesis' in window) {
          try { window.speechSynthesis.cancel(); } catch (e) {}
        }
        return;
      }
      if (!('speechSynthesis' in window)) return;
      window.speechSynthesis.cancel();
      const s = appState.exam.soalList[appState.currentIndex];
      if (!s) return;
      const teks = 'Soal nomor ' + s.no + '. ' + (s.stimulus || '') + '. ' + (s.pertanyaan || '');
      const utter = new SpeechSynthesisUtterance(teks);
      utter.lang = 'id-ID';
      utter.rate = 0.95;
      window.speechSynthesis.speak(utter);
    }

    // Alias pengaman jika ada pemanggilan bacakanSoal()
    function bacakanSoal() {
      bacakanSoalAktif();
    }

    // =========================================================
    // PENGUMPULAN JAWABAN & WAKTU HABIS
    // =========================================================
    function hitungStatistikJawaban() {
      let terjawab = 0;
      let ragu = 0;
      let kosong = 0;
      appState.exam.soalList.forEach(s => {
        const lengkap = isSoalTerjawabLengkap(s);
        if (appState.flags[s.no]) {
          ragu++;
        } else if (lengkap) {
          terjawab++;
        } else {
          kosong++;
        }
      });
      return { terjawab, ragu, kosong };
    }

    function konfirmasiKumpulkan() {
      document.querySelectorAll('#soalBodyContainer .cbt-math-editor').forEach(el => {
        syncMathEditorValue(el);
      });
      const stats = hitungStatistikJawaban();
      const belumLengkap = stats.kosong + stats.ragu;

      if (belumLengkap > 0) {
        bukaDialogCbt({
          type: 'warning',
          title: 'Jawaban Belum Lengkap',
          stats: stats,
          message: 'Masih ada ' + belumLengkap + ' soal yang belum terjawab lengkap atau masih ditandai ragu-ragu. Apakah Anda yakin ingin mengumpulkan sekarang?',
          cancelText: '← Periksa Kembali',
          confirmText: 'Ya, Kumpulkan ✔',
          onConfirm: () => prosesKirimKeServer(false)
        });
      } else {
        bukaDialogCbt({
          type: 'success',
          title: 'Siap Mengumpulkan Jawaban',
          stats: stats,
          message: 'Semua soal sudah terjawab lengkap! Setelah dikumpulkan, jawaban tidak dapat diubah lagi.',
          cancelText: '← Periksa Kembali',
          confirmText: 'Kumpulkan Sekarang ✔',
          onConfirm: () => prosesKirimKeServer(false)
        });
      }
    }

    function hentikanKameraProctoringMurid() {
      clearInterval(snapshotCameraInterval);
      snapshotCameraInterval = null;
      isSendingSnapshot = false;
      if (proctoringHiddenVideo) {
        try {
          proctoringHiddenVideo.pause();
          proctoringHiddenVideo.srcObject = null;
        } catch (e) {}
        proctoringHiddenVideo = null;
      }
      if (proctoringCameraStream) {
        try {
          proctoringCameraStream.getTracks().forEach(track => {
            try { track.stop(); } catch (e) {}
          });
        } catch (e) {}
        proctoringCameraStream = null;
      }
    }

    function tanganiWaktuHabis() {
      hentikanKameraProctoringMurid();
      bukaDialogCbt({
        type: 'timeout',
        title: 'Waktu Ujian Habis!',
        message: 'Waktu pengerjaan telah mencapai 00:00. Sistem sedang mengumpulkan jawaban Anda secara otomatis...',
        confirmText: 'Mengirim Jawaban...'
      });
      setTimeout(() => {
        tutupDialogCbt();
        prosesKirimKeServer(false);
      }, 1500);
    }

    function prosesKirimKeServer(isManualRetry) {
      clearInterval(timerInterval);
      clearInterval(cloudSyncInterval);
      hentikanKameraProctoringMurid();

      appState.phase = 'PENDING_SUBMIT';
      simpanLokal();

      if (!navigator.onLine) {
        setScreen('screenPending');
        mulaiAntreanOffline();
        return;
      }

      const btnRetry = document.getElementById('btnRetrySubmit');
      if (btnRetry) {
        btnRetry.disabled = true;
        btnRetry.textContent = 'Sedang Mengirim...';
      }

      const durasiTerpakai = Math.max(1, Math.round((appState.totalDetik - appState.sisaDetik) / 60));
      const payload = {
        mapel: appState.exam.mapel,
        agenda: appState.exam.agenda,
        noAbsen: appState.student.noAbsen,
        username: appState.student.username,
        namaMurid: appState.student.nama,
        durasiMenit: durasiTerpakai,
        pindahTab: appState.pindahTab || 0,
        jawaban: appState.answers,
        ragu: appState.flags || {}
      };

      google.script.run
        .withSuccessHandler(res => {
          if (btnRetry) {
            btnRetry.disabled = false;
            btnRetry.textContent = 'Coba Kirim Sekarang ↻';
          }

          if (!res || !res.success) {
            bukaDialogCbt({
              type: 'error',
              title: 'Pengiriman Ditolak Server',
              message: (res && res.message) ? res.message : 'Terjadi kendala saat menyimpan jawaban.',
              confirmText: 'Tutup'
            });
            return;
          }

          clearInterval(offlineRetryInterval);
          const doneStudent = appState.student;
          const doneExam = appState.exam;

          bersihkanLokal();
          appState.phase = 'DONE';
          document.body.classList.remove('abk-mode');
          keluarFullscreenSiswa();

          document.getElementById('doneNama').textContent = doneStudent.nama;
          document.getElementById('doneAbsen').textContent = doneStudent.noAbsen;
          document.getElementById('doneMapel').textContent = doneExam.mapel;
          document.getElementById('doneTimestamp').textContent = formatTanggalWaktuIndonesia(new Date());
          document.getElementById('doneSkorObj').textContent =
            res.skorObyektif + ' / ' + res.maksObyektif;
          document.getElementById('doneRowUraian').style.display =
            (res.maksUraian && res.maksUraian > 0) ? 'table-row' : 'none';

          setScreen('screenDone');

          bukaDialogCbt({
            type: 'success',
            title: 'Berhasil Terkirim!',
            message: 'Jawaban asesmen ' + doneExam.mapel + ' atas nama ' + doneStudent.nama + ' telah tersimpan aman di server ' + schoolBranding.namaSekolah + '.',
            confirmText: 'Lihat Bukti Selesai'
          });
        })
        .withFailureHandler(() => {
          if (btnRetry) {
            btnRetry.disabled = false;
            btnRetry.textContent = 'Coba Kirim Sekarang ↻';
          }
          setScreen('screenPending');
          mulaiAntreanOffline();
        })
        .submitJawaban(payload);
    }

    function mulaiAntreanOffline() {
      clearInterval(offlineRetryInterval);
      offlineRetryInterval = setInterval(() => {
        if (appState.phase === 'PENDING_SUBMIT' && navigator.onLine) {
          prosesKirimKeServer(false);
        }
      }, 10000);
    }

    function kembaliKeLoginSetelahSelesai() {
      bersihkanLokal();
      muatUlangAplikasiGas(true);
    }

    // =========================================================
    // FITUR KELUAR PAKSA BER-PIN & FULLSCREEN GUARD
    // =========================================================
    let exitModalMode = 'manual'; // 'manual' | 'fullscreen' | 'visibility'

    function bukaModalKeluarPaksa(mode) {
      exitModalMode = mode || 'manual';
      const isGuard = exitModalMode === 'fullscreen' || exitModalMode === 'visibility';

      const cardEl = document.getElementById('modalKeluarCard');
      const titleEl = document.getElementById('modalKeluarTitle');
      const descEl = document.getElementById('modalKeluarDesc');
      const inputEl = document.getElementById('inputPinKeluar');
      const actionsEl = document.getElementById('modalKeluarActions');

      inputEl.value = '';
      inputEl.type = 'password';
      document.getElementById('chkHapusDraftServer').checked = false;

      if (isGuard) {
        if (cardEl) cardEl.classList.add('guard-locked');
        titleEl.textContent = exitModalMode === 'visibility'
          ? '⚠️ Peringatan Keluar Layar / Pindah Tab'
          : '⚠️ Peringatan Keluar Mode Layar Penuh';
        descEl.innerHTML = 'Sistem mendeteksi Anda keluar dari mode layar penuh atau berpindah tampilan saat ujian berlangsung. Masukkan <strong>PIN Pengawas / Proktor</strong> untuk melanjutkan kembali ke layar penuh atau mengakhiri sesi.';
        inputEl.placeholder = 'Masukkan PIN Pengawas / Proktor...';
        actionsEl.innerHTML = `
          <button type="button" class="btn btn-success" onclick="prosesLanjutkanFullscreenGuard()">⛶ Lanjutkan Layar Penuh</button>
          <button type="button" class="btn btn-danger" id="btnProsesKeluarPaksa" onclick="prosesKeluarPaksa()">✕ Akhiri Sesi</button>
        `;
      } else {
        if (cardEl) cardEl.classList.remove('guard-locked');
        titleEl.textContent = 'Verifikasi PIN Keluar Sesi';
        descEl.innerHTML = 'Masukkan <strong>PIN Peserta</strong> atau <strong>PIN Pengawas / Proktor</strong> untuk mengakhiri sesi ujian yang sedang berjalan.';
        inputEl.placeholder = 'Masukkan PIN...';
        actionsEl.innerHTML = `
          <button type="button" class="btn btn-outline" onclick="tutupModalKeluarPaksa()">Batal</button>
          <button type="button" class="btn btn-danger" id="btnProsesKeluarPaksa" onclick="prosesKeluarPaksa()">Akhiri Sesi</button>
        `;
      }

      document.getElementById('modalKeluarPaksa').classList.add('open');
      setTimeout(() => inputEl.focus(), 120);
    }

    function tutupModalKeluarPaksa() {
      exitModalMode = 'manual';
      const cardEl = document.getElementById('modalKeluarCard');
      if (cardEl) cardEl.classList.remove('guard-locked');
      document.getElementById('modalKeluarPaksa').classList.remove('open');
    }

    function prosesLanjutkanFullscreenGuard() {
      const inputPin = String(document.getElementById('inputPinKeluar').value || '').trim();
      const pinGuru = String((appState.exam && appState.exam.pinGuru) || '199402').trim();

      if (!inputPin || inputPin !== pinGuru) {
        bukaDialogCbt({
          type: 'error',
          title: 'PIN Pengawas / Proktor Salah',
          message: 'Hanya Pengawas / Proktor yang dapat membuka kunci layar penuh. Silakan masukkan PIN Pengawas yang benar.',
          confirmText: 'Masukkan Ulang PIN',
          onConfirm: () => {
            const inp = document.getElementById('inputPinKeluar');
            if (inp) { inp.value = ''; inp.focus(); }
          }
        });
        return;
      }

      tutupModalKeluarPaksa();
      masukFullscreenSiswa(false);
      updateFullscreenUiState();
    }

    function prosesKeluarPaksa() {
      const inputPin = String(document.getElementById('inputPinKeluar').value || '').trim();
      const hapusDraftServer = document.getElementById('chkHapusDraftServer').checked;
      const isGuard = exitModalMode === 'fullscreen' || exitModalMode === 'visibility';

      const pinSiswa = String((appState.student && appState.student.pin) || '').trim();
      const pinSiswaNoZero = pinSiswa.replace(/^0+/, '');
      const pinGuru = String((appState.exam && appState.exam.pinGuru) || '199402').trim();

      const valid = isGuard
        ? (inputPin !== '' && inputPin === pinGuru)
        : (inputPin !== '' && (
            inputPin === pinSiswa ||
            (pinSiswaNoZero && inputPin === pinSiswaNoZero) ||
            inputPin === pinGuru
          ));

      if (!valid) {
        if (!isGuard) tutupModalKeluarPaksa();
        bukaDialogCbt({
          type: 'error',
          title: isGuard ? 'PIN Pengawas / Proktor Salah' : 'PIN Keluar Salah',
          message: isGuard
            ? 'PIN Pengawas / Proktor tidak cocok. Sesi tetap terkunci sampai Pengawas memverifikasi PIN.'
            : 'PIN yang dimasukkan tidak cocok dengan PIN Peserta maupun PIN Guru. Sesi ujian tidak dihentikan.',
          confirmText: 'Kembali',
          onConfirm: () => {
            if (isGuard) {
              const inp = document.getElementById('inputPinKeluar');
              if (inp) { inp.value = ''; inp.focus(); }
            }
          }
        });
        return;
      }

      const btn = document.getElementById('btnProsesKeluarPaksa');
      if (btn) {
        btn.disabled = true;
        btn.textContent = 'Memproses...';
      }

      const targetMapel = appState.exam.mapel;
      const targetAbsen = appState.student.noAbsen;

      const selesaikanKeluar = (pesanSukses) => {
        btn.disabled = false;
        btn.textContent = 'Akhiri Sesi';
        tutupModalKeluarPaksa();

        clearInterval(timerInterval);
        clearInterval(cloudSyncInterval);
        clearInterval(offlineRetryInterval);
        keluarFullscreenSiswa();
        bersihkanLokal();

        appState = {
          phase: 'LOGIN',
          student: null,
          exam: null,
          answers: {},
          flags: {},
          jodohShuffled: {},
          currentIndex: 0,
          totalDetik: 5400,
          sisaDetik: 5400,
          pindahTab: 0,
          hasRecoveredDraft: false
        };
        document.body.classList.remove('abk-mode');
        document.getElementById('formLogin').reset();
        muatDataAwalLogin();

        bukaDialogCbt({
          type: 'success',
          title: 'Sesi Berhasil Diakhiri',
          message: pesanSukses,
          confirmText: 'OK'
        });
      };

      if (hapusDraftServer && typeof google !== 'undefined' && google.script) {
        google.script.run
          .withSuccessHandler(() => {
            selesaikanKeluar('Sesi ujian di perangkat dan baris draf uji coba di server telah dihapus. Akun siap digunakan tes ulang dari awal.');
          })
          .withFailureHandler(() => {
            selesaikanKeluar('Sesi di perangkat berhasil diakhiri (hapus draf server gagal karena koneksi terputus).');
          })
          .hapusDraftUjiCoba({ mapel: targetMapel, noAbsen: targetAbsen });
      } else {
        selesaikanKeluar('Sesi ujian di perangkat ini berhasil diakhiri.');
      }
    }

    // =========================================================
    // SISTEM POPUP DALAM WEB BERANIMASI (PENGGANTI ALERT/CONFIRM)
    // =========================================================
    function bukaDialogCbt(opts) {
      const iconBox = document.getElementById('dialogIconContainer');
      const titleEl = document.getElementById('dialogTitle');
      const statsEl = document.getElementById('dialogStatsContainer');
      const msgEl = document.getElementById('dialogMessage');
      const actionsEl = document.getElementById('dialogActionsContainer');

      let svgHtml = '';
      if (opts.type === 'warning') {
        svgHtml = `
          <svg class="anim-pulse-warn" width="72" height="72" viewBox="0 0 72 72">
            <circle cx="36" cy="36" r="32" fill="#fef3c7" stroke="#f59e0b" stroke-width="3"/>
            <line x1="36" y1="20" x2="36" y2="40" stroke="#d97706" stroke-width="5" stroke-linecap="round"/>
            <circle cx="36" cy="50" r="3.2" fill="#d97706"/>
          </svg>`;
      } else if (opts.type === 'success') {
        svgHtml = `
          <svg class="anim-bounce-ok" width="72" height="72" viewBox="0 0 72 72">
            <circle cx="36" cy="36" r="32" fill="#dcfce7" stroke="#16a34a" stroke-width="3"/>
            <path class="anim-draw-path" d="M22 37 L32 47 L51 26" fill="none" stroke="#16a34a" stroke-width="5" stroke-linecap="round" stroke-linejoin="round"/>
          </svg>`;
      } else if (opts.type === 'error') {
        svgHtml = `
          <svg class="anim-shake-err" width="72" height="72" viewBox="0 0 72 72">
            <circle cx="36" cy="36" r="32" fill="#fee2e2" stroke="#dc2626" stroke-width="3"/>
            <path class="anim-draw-path" d="M25 25 L47 47 M47 25 L25 47" fill="none" stroke="#dc2626" stroke-width="5" stroke-linecap="round"/>
          </svg>`;
      } else if (opts.type === 'timeout') {
        svgHtml = `
          <svg width="72" height="72" viewBox="0 0 72 72">
            <circle cx="36" cy="36" r="32" fill="#fef3c7" stroke="#dc2626" stroke-width="3"/>
            <line x1="36" y1="36" x2="36" y2="18" stroke="#dc2626" stroke-width="4" stroke-linecap="round"/>
            <line class="anim-clock-hand" x1="36" y1="36" x2="50" y2="36" stroke="#d97706" stroke-width="3.5" stroke-linecap="round"/>
            <circle cx="36" cy="36" r="3" fill="#dc2626"/>
          </svg>`;
      }

      iconBox.innerHTML = svgHtml;
      titleEl.textContent = opts.title || 'Informasi';
      msgEl.textContent = opts.message || '';

      if (opts.stats) {
        statsEl.innerHTML = `
          <div class="stat-pills">
            <span class="stat-pill pill-ok">✓ Terjawab: ${opts.stats.terjawab}</span>
            <span class="stat-pill pill-ragu">? Ragu: ${opts.stats.ragu}</span>
            <span class="stat-pill pill-empty">✕ Kosong: ${opts.stats.kosong}</span>
          </div>`;
      } else {
        statsEl.innerHTML = '';
      }

      actionsEl.innerHTML = '';
      if (opts.cancelText) {
        const btnCancel = document.createElement('button');
        btnCancel.type = 'button';
        btnCancel.className = 'btn btn-outline';
        btnCancel.textContent = opts.cancelText;
        btnCancel.onclick = () => {
          tutupDialogCbt();
          if (typeof opts.onCancel === 'function') opts.onCancel();
        };
        actionsEl.appendChild(btnCancel);
      }

      if (opts.confirmText) {
        const btnOk = document.createElement('button');
        btnOk.type = 'button';
        btnOk.className = opts.type === 'error' ? 'btn btn-danger' : 'btn btn-success';
        btnOk.textContent = opts.confirmText;
        btnOk.onclick = () => {
          tutupDialogCbt();
          if (typeof opts.onConfirm === 'function') opts.onConfirm();
        };
        actionsEl.appendChild(btnOk);
      }

      document.getElementById('modalCbtDialog').classList.add('open');
    }

    function tutupDialogCbt() {
      document.getElementById('modalCbtDialog').classList.remove('open');
    }

    // =========================================================
    // FITUR RUANG PROKTOR & GURU (PRA & PASCA ASESMEN)
    // =========================================================
    function bukaModalLoginProktor() {
      document.getElementById('inputProctorUser').value = '';
      document.getElementById('inputProctorPass').value = '';
      document.getElementById('modalLoginProktor').classList.add('open');
      setTimeout(() => document.getElementById('inputProctorUser').focus(), 120);
    }

    function tutupModalLoginProktor() {
      document.getElementById('modalLoginProktor').classList.remove('open');
    }

    function handleLoginProktor(e) {
      e.preventDefault();
      const btn = document.getElementById('btnSubmitProctorLogin');
      const creds = {
        username: document.getElementById('inputProctorUser').value,
        password: document.getElementById('inputProctorPass').value
      };

      btn.disabled = true;
      btn.textContent = 'Memverifikasi...';

      google.script.run
        .withSuccessHandler(res => {
          btn.disabled = false;
          btn.textContent = 'Masuk Panel Proktor →';
          if (!res || !res.success) {
            tutupModalLoginProktor();
            bukaDialogCbt({
              type: 'error',
              title: 'Login Proktor Gagal',
              message: (res && res.message) ? res.message : 'Username atau Password Proktor salah.',
              confirmText: 'Coba Lagi',
              onConfirm: () => bukaModalLoginProktor()
            });
            return;
          }

          tutupModalLoginProktor();
          proctorState.proctor = res.proctor;
          try {
            sessionStorage.setItem(PROCTOR_SESSION_KEY, JSON.stringify(res.proctor));
          } catch (err) {}
          masukKeDashboardProktor();
        })
        .withFailureHandler(err => {
          btn.disabled = false;
          btn.textContent = 'Masuk Panel Proktor →';
          tutupModalLoginProktor();
          bukaDialogCbt({
            type: 'error',
            title: 'Gangguan Server',
            message: err.message,
            confirmText: 'Tutup'
          });
        })
        .loginProktor(creds);
    }

    function terapkanPembatasanMenuRoleProktor() {
      const loginRole = String((proctorState.proctor && proctorState.proctor.loginRole) || 'admin').trim().toLowerCase();
      const isGuru = loginRole === 'guru';
      const hiddenTabsForGuru = ['jadwal', 'peserta', 'tarafserap', 'pengaturan'];

      document.querySelectorAll('.proctor-tab-btn').forEach(btn => {
        const tabName = String(btn.getAttribute('data-tab') || '').trim();
        const shouldHide = isGuru && hiddenTabsForGuru.includes(tabName);
        btn.style.display = shouldHide ? 'none' : '';
      });

      // Sembunyikan grup/judul kategori sidebar jika seluruh tombol di dalamnya tersembunyi
      document.querySelectorAll('.proctor-nav-group, .sidebar-nav-group, [data-sidebar-group]').forEach(groupEl => {
        const btns = Array.from(groupEl.querySelectorAll('.proctor-tab-btn'));
        if (btns.length > 0) {
          groupEl.style.display = btns.every(b => b.style.display === 'none') ? 'none' : '';
        }
      });

      document.querySelectorAll('.proctor-nav-group-label, .proctor-sidebar-title, .sidebar-category, .nav-section-title, [data-sidebar-category]').forEach(titleEl => {
        let next = titleEl.nextElementSibling;
        let hasAnyBtn = false;
        let hasVisibleBtn = false;
        while (next && !next.matches('.proctor-nav-group-label, .proctor-sidebar-title, .sidebar-category, .nav-section-title, [data-sidebar-category], .proctor-nav-divider')) {
          if (next.matches('.proctor-tab-btn')) {
            hasAnyBtn = true;
            if (next.style.display !== 'none') hasVisibleBtn = true;
          } else {
            const innerBtns = Array.from(next.querySelectorAll('.proctor-tab-btn'));
            if (innerBtns.length > 0) {
              hasAnyBtn = true;
              if (innerBtns.some(b => b.style.display !== 'none')) hasVisibleBtn = true;
            }
          }
          next = next.nextElementSibling;
        }
        if (hasAnyBtn) {
          titleEl.style.display = hasVisibleBtn ? '' : 'none';
        }
      });

      if (isGuru && hiddenTabsForGuru.includes(proctorState.activeTab)) {
        proctorState.activeTab = 'monitor';
        document.querySelectorAll('.proctor-tab-btn').forEach(b => {
          b.classList.toggle('active', b.getAttribute('data-tab') === 'monitor');
        });
        syncProctorContextFilterVisibility('monitor');
      }
    }

    function renderProctorIdentityStack() {
      if (!proctorState.proctor) return;
      terapkanPembatasanMenuRoleProktor();
      const nameEl = document.getElementById('proctorNameText');
      const roleEl = document.getElementById('proctorRoleText');
      if (nameEl) nameEl.textContent = proctorState.proctor.nama || 'Proktor Utama';
      if (roleEl) {
        const roleStr = proctorState.proctor.role || 'Proktor';
        roleEl.textContent = schoolBranding.namaSekolah
          ? (roleStr + ' • ' + schoolBranding.namaSekolah)
          : roleStr;
      }
    }

    const PROCTOR_SIDEBAR_COLLAPSE_KEY = 'cbt_proctor_sidebar_collapsed_v1';
    const PROCTOR_ASESMEN_TABS = ['monitor', 'soal', 'ljm', 'koreksi', 'analisis', 'tindaklanjut'];
    const PROCTOR_MAPEL_FILTER_TABS = ['soal', 'ljm', 'koreksi', 'analisis', 'tindaklanjut'];

    function initProctorSidebarState() {
      const ws = document.getElementById('proctorWorkspace');
      const btn = document.getElementById('btnToggleProctorSidebar');
      if (!ws) return;

      let isCollapsed = false;
      try {
        isCollapsed = localStorage.getItem(PROCTOR_SIDEBAR_COLLAPSE_KEY) === '1';
      } catch (e) {}

      ws.classList.toggle('sidebar-collapsed', isCollapsed);
      if (btn) {
        if (window.innerWidth <= 860) {
          btn.textContent = ws.classList.contains('mobile-nav-open') ? '▲' : '☰';
        } else {
          btn.textContent = isCollapsed ? '▶' : '◀';
        }
      }
    }

    function toggleProctorSidebar() {
      const ws = document.getElementById('proctorWorkspace');
      const btn = document.getElementById('btnToggleProctorSidebar');
      if (!ws) return;

      if (window.innerWidth <= 860) {
        const isOpen = ws.classList.toggle('mobile-nav-open');
        if (btn) btn.textContent = isOpen ? '▲' : '☰';
        return;
      }

      const collapsed = ws.classList.toggle('sidebar-collapsed');
      if (btn) btn.textContent = collapsed ? '▶' : '◀';
      try {
        localStorage.setItem(PROCTOR_SIDEBAR_COLLAPSE_KEY, collapsed ? '1' : '0');
      } catch (e) {}
    }

    const PROCTOR_HASIL_TABS = ['ljm', 'koreksi', 'analisis', 'tindaklanjut'];

    function injectSessionBadgesInProctorContainer() {
      const tab = proctorState.activeTab;
      // Tab koreksi merender badge sesinya sendiri secara langsung
      if (tab === 'koreksi' || !PROCTOR_HASIL_TABS.includes(tab)) return;
      if (!proctorState.data || !Array.isArray(proctorState.data.hasilList)) return;

      const box = document.getElementById('proctorContentContainer');
      if (!box) return;

      const mapelAktif = String(proctorState.selectedMapel || '').trim().toLowerCase();
      const mapelHasil = proctorState.data.hasilList.filter(
        h => String(h.mapel || '').trim().toLowerCase() === mapelAktif
      );
      if (mapelHasil.length === 0) return;

      const byRowIndex = {};
      const byStudentQueue = {};
      mapelHasil.forEach(h => {
        if (h.rowIndex) byRowIndex[String(h.rowIndex)] = h;
        const stKey = String(h.noAbsen || '').trim() + '||' + String(h.namaMurid || '').trim().toLowerCase();
        if (!byStudentQueue[stKey]) byStudentQueue[stKey] = [];
        byStudentQueue[stKey].push(h);
      });

      const queueCursor = {};
      box.querySelectorAll('tbody tr').forEach(tr => {
        if (tr.dataset.hasSesiBadge === '1' || tr.querySelector('[data-sesi-badge="1"], [data-sesi-badge-injected="1"]')) return;

        let matchedItem = null;
        const actionEl = tr.querySelector('[onclick]');
        if (actionEl) {
          const onclickStr = actionEl.getAttribute('onclick') || '';
          const mRow = onclickStr.match(/\((\d+)\)/);
          if (mRow && byRowIndex[mRow[1]]) {
            matchedItem = byRowIndex[mRow[1]];
          }
        }

        const tds = Array.from(tr.querySelectorAll('td'));
        if (!matchedItem && tds.length >= 2) {
          const col0 = String(tds[0].textContent || '').trim();
          const col1Raw = String(tds[1].textContent || '').trim();
          for (let i = 0; i < mapelHasil.length; i++) {
            const cand = mapelHasil[i];
            if (String(cand.noAbsen || '').trim() === col0 && col1Raw.toLowerCase().includes(String(cand.namaMurid || '').trim().toLowerCase())) {
              const stKey = col0 + '||' + String(cand.namaMurid || '').trim().toLowerCase();
              const idx = queueCursor[stKey] || 0;
              const qList = byStudentQueue[stKey] || [cand];
              matchedItem = qList[Math.min(idx, qList.length - 1)];
              queueCursor[stKey] = idx + 1;
              break;
            }
          }
        }

        if (matchedItem) {
          const namaLower = String(matchedItem.namaMurid || '').trim().toLowerCase();
          const targetTd = tds.find(td => String(td.textContent || '').trim().toLowerCase().includes(namaLower)) || tds[1];
          if (targetTd) {
            tr.dataset.hasSesiBadge = '1';
            targetTd.insertAdjacentHTML('beforeend', buildBadgeSesiUjianProktor(matchedItem));
          }
        }
      });

      if (tab === 'ljm') {
        box.querySelectorAll('select option').forEach(opt => {
          if (opt.dataset.sesiOptTagged === '1') return;
          const val = String(opt.value || '').trim();
          if (!val) return;
          const matchedOpt = byRowIndex[val] || mapelHasil.find(h => String(h.noAbsen || '').trim() === val);
          if (matchedOpt && matchedOpt.sesiUjian) {
            opt.dataset.sesiOptTagged = '1';
            if (!String(opt.textContent || '').includes(matchedOpt.sesiUjian)) {
              opt.textContent = String(opt.textContent || '').trim() + ' — [' + matchedOpt.sesiUjian + ']';
            }
          }
        });

        const selectedLjm = String(proctorState.selectedLjmAbsen || '').trim();
        const activeLjmItem = byRowIndex[selectedLjm] ||
          mapelHasil.find(h => String(h.noAbsen || '').trim() === selectedLjm) ||
          mapelHasil[0];

        if (activeLjmItem && !box.querySelector('[data-sesi-badge="1"], [data-sesi-badge-injected="1"]')) {
          const namaLower = String(activeLjmItem.namaMurid || '').trim().toLowerCase();
          const candidates = Array.from(box.querySelectorAll('strong, b, h4, td, span, div')).filter(el =>
            el.children.length === 0 &&
            String(el.textContent || '').trim().toLowerCase() === namaLower
          );
          if (candidates.length > 0) {
            candidates[0].insertAdjacentHTML('beforeend', buildBadgeSesiUjianProktor(activeLjmItem));
          }
        }
      }
    }

    function ensureRenderProctorActiveTabHook() {
      if (typeof window.renderProctorActiveTab === 'function' && !window.renderProctorActiveTab.__sesiWrapped) {
        const origFn = window.renderProctorActiveTab;
        const wrappedFn = function() {
          const out = origFn.apply(this, arguments);
          injectSessionBadgesInProctorContainer();
          return out;
        };
        wrappedFn.__sesiWrapped = true;
        window.renderProctorActiveTab = wrappedFn;
      }
    }

    function syncProctorContextFilterVisibility(tabName) {
      const filterBar = document.getElementById('proctorContextFilterBar');
      if (!filterBar) return;

      // Filter Mata Pelajaran Aktif disembunyikan pada Tab 1 (monitor) dan menu umum
      const showMapelFilter = PROCTOR_MAPEL_FILTER_TABS.includes(tabName);
      filterBar.classList.toggle('visible', showMapelFilter);
      filterBar.style.display = showMapelFilter ? '' : 'none';

      // Hapus elemen dropdown Sesi duplikat pada baris konteks atas
      const oldSesiWrap = document.getElementById('proctorSesiFilterWrap');
      if (oldSesiWrap) oldSesiWrap.remove();
    }

    function masukKeDashboardProktor() {
      appState.phase = 'PROCTOR';
      setScreen('screenProctor');
      document.getElementById('hudExamTitle').textContent = 'Panel Proktor & Guru';
      initProctorSidebarState();
      terapkanPembatasanMenuRoleProktor();
      syncProctorContextFilterVisibility(proctorState.activeTab);
      renderProctorIdentityStack();
      muatDataProktor(false, false);
      mulaiAutoRefreshProktor();
    }

    function logoutProktor() {
      clearInterval(tokenCountdownInterval);
      clearInterval(proctorAutoRefreshInterval);
      try {
        sessionStorage.removeItem(PROCTOR_SESSION_KEY);
      } catch (e) {}
      proctorState.proctor = null;
      proctorState.data = null;
      muatDataAwalLogin();
    }

    function muatDataProktor(showToast, isSilentAuto) {
      if (isProctorRefreshing && isSilentAuto) return;
      isProctorRefreshing = true;

      const box = document.getElementById('proctorContentContainer');
      if (!proctorState.data && !isSilentAuto) {
        box.innerHTML = '<div class="card" style="text-align:center; padding:32px;">Memuat data pra &amp; pasca asesmen dari server...</div>';
      }

      google.script.run
        .withSuccessHandler(res => {
          isProctorRefreshing = false;
          if (!res || !res.success || appState.phase !== 'PROCTOR') return;
          proctorState.rawHasilList = Array.isArray(res.hasilList) ? res.hasilList.slice() : [];
          proctorState.data = res;

          if (res.serverNowMs) {
            serverClockOffsetMs = Number(res.serverNowMs) - Date.now();
          }
          if (Array.isArray(res.jadwalList)) {
            jadwalHariIniList = res.jadwalList
              .filter(j => j.isToday && j.status === 'AKTIF')
              .sort((a, b) => (a.jamMulai || '00:00').localeCompare(b.jamMulai || '00:00'));
            updateJamHeaderDanTicker();
          }
          if (res.config) {
            applySchoolBranding(res.config);
            renderProctorIdentityStack();
          }

          const liveBadge = document.getElementById('proctorLiveSyncBadge');
          if (liveBadge) {
            const nowStr = new Date().toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit', second: '2-digit' });
            liveBadge.textContent = '● Live ' + nowStr;
          }

          const selMapel = document.getElementById('proctorMapelFilter');
          const prevMapel = proctorState.selectedMapel;
          selMapel.innerHTML = '';

          if (!res.mapelList || res.mapelList.length === 0) {
            selMapel.innerHTML = '<option value="">Belum Ada Mapel</option>';
            proctorState.selectedMapel = '';
          } else {
            res.mapelList.forEach(m => {
              const opt = document.createElement('option');
              opt.value = m;
              opt.textContent = m;
              selMapel.appendChild(opt);
            });
            const aktifCfgFirst = String((res.config && res.config.Mapel_Aktif) || '').split(',')[0].trim();
            if (prevMapel && res.mapelList.includes(prevMapel)) {
              proctorState.selectedMapel = prevMapel;
            } else if (aktifCfgFirst && res.mapelList.includes(aktifCfgFirst)) {
              proctorState.selectedMapel = aktifCfgFirst;
            } else {
              proctorState.selectedMapel = res.mapelList[0];
            }
            selMapel.value = proctorState.selectedMapel;
          }

          ensureRenderProctorActiveTabHook();
          syncProctorContextFilterVisibility(proctorState.activeTab);
          renderProctorActiveTab();
          injectSessionBadgesInProctorContainer();
          mulaiCountdownTokenProktor();

          if (showToast) {
            bukaDialogCbt({
              type: 'success',
              title: 'Data Diperbarui',
              message: 'Data jadwal, mapel, token, peserta, dan hasil asesmen telah disinkronkan.',
              confirmText: 'OK'
            });
          }
        })
        .withFailureHandler(err => {
          isProctorRefreshing = false;
          if (!isSilentAuto) {
            box.innerHTML = '<div class="card" style="color:var(--danger);">Gagal memuat data: ' + escapeHtml(err.message) + '</div>';
          }
        })
        .getProctorDashboardData({
          loginRole: String((proctorState.proctor && proctorState.proctor.loginRole) || 'admin').trim().toLowerCase(),
          nip: String((proctorState.proctor && proctorState.proctor.username) || '').trim()
        });
    }

    function onProctorMapelChange() {
      proctorState.selectedMapel = document.getElementById('proctorMapelFilter').value;
      proctorState.selectedLjmAbsen = '';
      tutupProctorGridCallout(true);
      ensureRenderProctorActiveTabHook();
      renderProctorActiveTab();
      injectSessionBadgesInProctorContainer();
    }

    function switchProctorTab(tabName) {
      const loginRole = String((proctorState.proctor && proctorState.proctor.loginRole) || 'admin').trim().toLowerCase();
      if (loginRole === 'guru' && ['jadwal', 'peserta', 'tarafserap', 'pengaturan'].includes(tabName)) {
        tabName = 'monitor';
      }
      proctorState.activeTab = tabName;
      tutupProctorGridCallout(true);
      document.querySelectorAll('.proctor-tab-btn').forEach(b => {
        b.classList.toggle('active', b.getAttribute('data-tab') === tabName);
      });

      const ws = document.getElementById('proctorWorkspace');
      const btn = document.getElementById('btnToggleProctorSidebar');
      if (ws && window.innerWidth <= 860) {
        ws.classList.remove('mobile-nav-open');
        if (btn) btn.textContent = '☰';
      }

      ensureRenderProctorActiveTabHook();
      syncProctorContextFilterVisibility(tabName);
      if (tabName === 'tarafserap') {
        renderTabTarafSerap();
        return;
      }
      renderProctorActiveTab();
      injectSessionBadgesInProctorContainer();
    }

    // =========================================================
    // MODUL REKAPITULASI NILAI (LINTAS MAPEL & OLAHAN PERBAIKAN)
    // =========================================================
    let rekapUiState = {
      loaded: false,
      loading: false,
      saving: false,
      syncingMurni: false,
      modeAturan: 'MAX_BEST', // 'MAX_BEST' | 'CAP_KKTP' | 'MANUAL_GURU'
      viewMode: 'LENGKAP',    // 'LENGKAP' | 'RINGKAS'
      searchQuery: '',
      statusFilter: 'ALL',    // 'ALL' | 'REMEDIAL' | 'TUNTAS'
      hasUnsavedChanges: false,
      lastSavedInfo: '',
      kktp: 76,
      mapelList: [],
      baseRows: [],
      perbaikanDraft: {},     // perbaikanDraft[noAbsen][mapelNama] = number | null
      manualJadiDraft: {}     // manualJadiDraft[noAbsen][mapelNama] = number | null
    };

    function normalizeModeAturanFrontend(rawMode) {
      const m = String(rawMode || 'MAX_BEST').trim().toUpperCase();
      if (m === 'CAP_KKTP' || m === 'MAKS_KKTP') return 'CAP_KKTP';
      if (m === 'MANUAL_GURU' || m === 'MANUAL') return 'MANUAL_GURU';
      return 'MAX_BEST';
    }

    function roundNilai1Desimal(val) {
      if (val === null || val === undefined || val === '' || isNaN(Number(val))) return null;
      return Math.round(Number(val) * 10) / 10;
    }

    function hitungNilaiJadiFrontend(murni, perbaikan, modeAturan, kktp, manualJadi) {
      const hasM = murni !== null && murni !== undefined && murni !== '' && !isNaN(Number(murni));
      const hasP = perbaikan !== null && perbaikan !== undefined && perbaikan !== '' && !isNaN(Number(perbaikan));
      const hasManual = manualJadi !== null && manualJadi !== undefined && manualJadi !== '' && !isNaN(Number(manualJadi));

      const mVal = hasM ? roundNilai1Desimal(Number(murni)) : null;
      const pVal = hasP ? roundNilai1Desimal(Number(perbaikan)) : null;
      const manualVal = hasManual ? roundNilai1Desimal(Number(manualJadi)) : null;
      const kktpVal = Number(kktp || 76);
      const mode = normalizeModeAturanFrontend(modeAturan);

      const hitungMaxBest = () => {
        if (mVal === null && pVal === null) return null;
        if (mVal === null) return pVal;
        if (pVal === null) return mVal;
        return roundNilai1Desimal(Math.max(mVal, pVal));
      };

      // Opsi 3: MANUAL_GURU -> gunakan input manual guru, fallback ke MAX_BEST jika kosong
      if (mode === 'MANUAL_GURU') {
        if (manualVal !== null) return manualVal;
        return hitungMaxBest();
      }

      // Opsi 2: CAP_KKTP -> batas maksimal KKTP untuk nilai di bawah KKTP
      if (mode === 'CAP_KKTP') {
        if (mVal === null && pVal === null) return null;
        if (mVal === null) return roundNilai1Desimal(Math.min(kktpVal, pVal));
        if (mVal < kktpVal && pVal !== null && pVal > 0) {
          return roundNilai1Desimal(Math.min(kktpVal, Math.max(mVal, pVal)));
        }
        return mVal;
      }

      // Default Opsi 1: MAX_BEST (Nilai Terbaik)
      return hitungMaxBest();
    }

    function hitungMatriksRekapNilaiOlahan() {
      const kktpVal = Number(rekapUiState.kktp || (proctorState.data && proctorState.data.config && proctorState.data.config.KKTP) || 76);
      const modeAturan = normalizeModeAturanFrontend(rekapUiState.modeAturan || 'MAX_BEST');
      const mapelList = rekapUiState.mapelList || [];
      const baseRows = rekapUiState.baseRows || [];

      const statMapelAcc = {};
      mapelList.forEach(mp => {
        statMapelAcc[mp.nama] = {
          sumMurni: 0,
          countMurni: 0,
          sumJadi: 0,
          countJadi: 0,
          tuntasCount: 0,
          belumTuntasCount: 0,
          maxJadi: null,
          minJadi: null
        };
      });

      let totalSumRataKelas = 0;
      let countMuridDenganNilai = 0;
      let tuntasSemuaCount = 0;
      let perluRemedialCount = 0;

      const computedRows = baseRows.map(r => {
        const nilaiByMapel = {};
        let jumlahOlahan = 0;
        let mapelTerisi = 0;
        let mapelTuntas = 0;
        const belumTuntasList = [];

        mapelList.forEach(mp => {
          const baseCell = (r.nilaiByMapel && r.nilaiByMapel[mp.nama]) || {};
          const mVal = baseCell.murni !== undefined && baseCell.murni !== null ? roundNilai1Desimal(baseCell.murni) : null;

          const draftMurid = rekapUiState.perbaikanDraft[r.noAbsen] || {};
          const pVal = Object.prototype.hasOwnProperty.call(draftMurid, mp.nama)
            ? draftMurid[mp.nama]
            : (baseCell.perbaikan !== undefined && baseCell.perbaikan !== null ? roundNilai1Desimal(baseCell.perbaikan) : null);

          const draftManualMurid = (rekapUiState.manualJadiDraft && rekapUiState.manualJadiDraft[r.noAbsen]) || {};
          const manualVal = Object.prototype.hasOwnProperty.call(draftManualMurid, mp.nama)
            ? draftManualMurid[mp.nama]
            : (baseCell.manualJadi !== undefined && baseCell.manualJadi !== null ? roundNilai1Desimal(baseCell.manualJadi) : null);

          const nVal = hitungNilaiJadiFrontend(mVal, pVal, modeAturan, kktpVal, manualVal);
          const isTuntas = nVal !== null ? (nVal >= kktpVal) : null;

          const acc = statMapelAcc[mp.nama];
          if (mVal !== null) {
            acc.sumMurni += mVal;
            acc.countMurni++;
          }
          if (nVal !== null) {
            jumlahOlahan += nVal;
            mapelTerisi++;
            acc.sumJadi += nVal;
            acc.countJadi++;
            if (isTuntas) {
              mapelTuntas++;
              acc.tuntasCount++;
            } else {
              belumTuntasList.push(mp.nama);
              acc.belumTuntasCount++;
            }
            if (acc.maxJadi === null || nVal > acc.maxJadi) acc.maxJadi = nVal;
            if (acc.minJadi === null || nVal < acc.minJadi) acc.minJadi = nVal;
          }

          nilaiByMapel[mp.nama] = {
            murni: mVal,
            perbaikan: pVal,
            riwayatPerbaikan: Array.isArray(baseCell.riwayatPerbaikan) ? baseCell.riwayatPerbaikan.slice() : [],
            manualJadi: manualVal,
            jadi: nVal,
            tuntas: isTuntas
          };
        });

        const jumlahBulat = mapelTerisi > 0 ? roundNilai1Desimal(jumlahOlahan) : 0;
        const rataRata = mapelTerisi > 0 ? roundNilai1Desimal(jumlahOlahan / mapelTerisi) : null;

        let statusKetuntasan = 'Belum Ada Nilai';
        let statusKode = 'KOSONG';
        if (mapelTerisi > 0) {
          totalSumRataKelas += rataRata;
          countMuridDenganNilai++;
          if (belumTuntasList.length > 0) {
            statusKetuntasan = 'Remedial (' + belumTuntasList.length + ' Mapel)';
            statusKode = 'REMEDIAL';
            perluRemedialCount++;
          } else if (mapelTerisi < mapelList.length) {
            statusKetuntasan = 'Tuntas Sebagian (' + mapelTuntas + '/' + mapelList.length + ')';
            statusKode = 'TUNTAS_SEBAGIAN';
          } else {
            statusKetuntasan = 'Tuntas (Semua Mapel)';
            statusKode = 'TUNTAS_SEMUA';
            tuntasSemuaCount++;
          }
        }

        return {
          noAbsen: r.noAbsen,
          username: r.username || r.nisn || '',
          nisn: r.nisn || r.username || '',
          nama: r.nama,
          isAbk: r.isAbk,
          nilaiByMapel: nilaiByMapel,
          jumlahOlahan: jumlahBulat,
          rataRata: rataRata,
          mapelTerisi: mapelTerisi,
          mapelTuntas: mapelTuntas,
          belumTuntasList: belumTuntasList,
          statusKetuntasan: statusKetuntasan,
          statusKode: statusKode
        };
      });

      const statistikPerMapel = {};
      mapelList.forEach(mp => {
        const acc = statMapelAcc[mp.nama];
        statistikPerMapel[mp.nama] = {
          pesertaDinilai: acc.countJadi,
          tuntasCount: acc.tuntasCount,
          belumTuntasCount: acc.belumTuntasCount,
          tarafSerapPersen: acc.countJadi > 0 ? roundNilai1Desimal((acc.tuntasCount / acc.countJadi) * 100) : 0,
          rataRataMurni: acc.countMurni > 0 ? roundNilai1Desimal(acc.sumMurni / acc.countMurni) : null,
          rataRataJadi: acc.countJadi > 0 ? roundNilai1Desimal(acc.sumJadi / acc.countJadi) : null,
          nilaiTertinggi: acc.maxJadi,
          nilaiTerendah: acc.minJadi
        };
      });

      // Simpan ke variabel global rekapNilaiOlahan untuk dipakai langsung oleh modul Taraf Serap
      rekapNilaiOlahan = {
        loaded: true,
        kktp: kktpVal,
        modeAturan: modeAturan,
        viewMode: rekapUiState.viewMode,
        lastSavedInfo: rekapUiState.lastSavedInfo,
        mapelList: mapelList,
        muridRows: computedRows,
        statistikPerMapel: statistikPerMapel,
        statistikKlasikal: {
          totalMurid: computedRows.length,
          muridDinilai: countMuridDenganNilai,
          tuntasSemuaCount: tuntasSemuaCount,
          perluRemedialCount: perluRemedialCount,
          rataRataKelas: countMuridDenganNilai > 0 ? roundNilai1Desimal(totalSumRataKelas / countMuridDenganNilai) : null
        }
      };
      window.rekapNilaiOlahan = rekapNilaiOlahan;
      return rekapNilaiOlahan;
    }

    function muatDataRekapNilaiOlahan(preserveUnsavedDraft) {
      if (rekapUiState.loading) return;
      rekapUiState.loading = true;
      renderTabRekapNilai();

      google.script.run
        .withSuccessHandler(res => {
          rekapUiState.loading = false;
          rekapUiState.syncingMurni = false;

          if (!res || !res.success) {
            bukaDialogCbt({
              type: 'error',
              title: 'Gagal Memuat Rekap Nilai',
              message: (res && res.message) ? res.message : 'Tidak dapat mengambil data rekapitulasi nilai dari server.',
              confirmText: 'Tutup'
            });
            renderTabRekapNilai();
            return;
          }

          rekapUiState.loaded = true;
          rekapUiState.kktp = Number(res.kktp || 76);
          if (!preserveUnsavedDraft) {
            rekapUiState.modeAturan = normalizeModeAturanFrontend(res.modeAturan || 'MAX_BEST');
            rekapUiState.hasUnsavedChanges = false;
          }
          rekapUiState.lastSavedInfo = res.lastSavedInfo || '';
          rekapUiState.mapelList = res.mapelList || [];
          rekapUiState.baseRows = res.rows || [];

          const nextDraft = {};
          const nextManualDraft = {};
          (res.rows || []).forEach(r => {
            nextDraft[r.noAbsen] = {};
            nextManualDraft[r.noAbsen] = {};
            (res.mapelList || []).forEach(mp => {
              const cellSrv = (r.nilaiByMapel && r.nilaiByMapel[mp.nama]) || {};
              const serverP = cellSrv.perbaikan !== undefined ? cellSrv.perbaikan : null;
              const serverManual = cellSrv.manualJadi !== undefined ? cellSrv.manualJadi : null;

              if (preserveUnsavedDraft &&
                  rekapUiState.perbaikanDraft[r.noAbsen] &&
                  Object.prototype.hasOwnProperty.call(rekapUiState.perbaikanDraft[r.noAbsen], mp.nama)) {
                nextDraft[r.noAbsen][mp.nama] = rekapUiState.perbaikanDraft[r.noAbsen][mp.nama];
              } else {
                nextDraft[r.noAbsen][mp.nama] = serverP;
              }

              if (preserveUnsavedDraft &&
                  rekapUiState.manualJadiDraft &&
                  rekapUiState.manualJadiDraft[r.noAbsen] &&
                  Object.prototype.hasOwnProperty.call(rekapUiState.manualJadiDraft[r.noAbsen], mp.nama)) {
                nextManualDraft[r.noAbsen][mp.nama] = rekapUiState.manualJadiDraft[r.noAbsen][mp.nama];
              } else {
                nextManualDraft[r.noAbsen][mp.nama] = serverManual;
              }
            });
          });
          rekapUiState.perbaikanDraft = nextDraft;
          rekapUiState.manualJadiDraft = nextManualDraft;

          hitungMatriksRekapNilaiOlahan();
          if (proctorState.activeTab === 'tarafserap') {
            renderTabTarafSerap();
          } else {
            renderTabRekapNilai();
          }
        })
        .withFailureHandler(err => {
          rekapUiState.loading = false;
          rekapUiState.syncingMurni = false;
          bukaDialogCbt({
            type: 'error',
            title: 'Gangguan Server',
            message: err.message,
            confirmText: 'Tutup'
          });
          if (proctorState.activeTab === 'tarafserap') {
            renderTabTarafSerap();
          } else {
            renderTabRekapNilai();
          }
        })
        .getRekapNilaiOlahanData({
          loginRole: String((proctorState.proctor && proctorState.proctor.loginRole) || 'admin').trim().toLowerCase(),
          nip: String((proctorState.proctor && proctorState.proctor.username) || '').trim()
        });
    }

    function sinkronkanNilaiMurniRekapNilai() {
      rekapUiState.syncingMurni = true;
      muatDataRekapNilaiOlahan(true);
    }

    function ubahModeAturanRekapNilai(newMode) {
      if (rekapUiState.modeAturan === newMode) return;
      rekapUiState.modeAturan = newMode;
      rekapUiState.hasUnsavedChanges = true;
      hitungMatriksRekapNilaiOlahan();
      renderTabRekapNilai();
    }

    function ubahViewModeRekapNilai(newView) {
      if (rekapUiState.viewMode === newView) return;
      rekapUiState.viewMode = newView;
      if (rekapNilaiOlahan) {
        rekapNilaiOlahan.viewMode = newView;
        window.rekapNilaiOlahan = rekapNilaiOlahan;
      }
      renderTabRekapNilai();
    }

    function filterMuridRekapNilai(muridRows) {
      const qTrim = String(rekapUiState.searchQuery || '').trim();
      const qLower = qTrim.toLowerCase();
      const isNumericQuery = /^\d+$/.test(qLower);

      return (muridRows || []).filter(r => {
        if (qLower) {
          const absenStr = String(r.noAbsen || '').trim().toLowerCase();
          const nisnStr = String(r.username || r.nisn || '').trim().toLowerCase();
          const namaStr = String(r.nama || '').trim().toLowerCase();

          // Pencocokan tepat (exact match) untuk No. Absen & NISN
          const matchAbsenExact = isNumericQuery
            ? (absenStr === qLower || (absenStr.replace(/^0+/, '') || '0') === (qLower.replace(/^0+/, '') || '0'))
            : (absenStr === qLower);
          const matchNisnExact = nisnStr !== '' && nisnStr === qLower;
          const matchNama = namaStr.includes(qLower);

          if (!matchAbsenExact && !matchNisnExact && !matchNama) return false;
        }
        if (rekapUiState.statusFilter === 'REMEDIAL') return r.statusKode === 'REMEDIAL';
        if (rekapUiState.statusFilter === 'TUNTAS') return r.statusKode === 'TUNTAS_SEMUA' || r.statusKode === 'TUNTAS_SEBAGIAN';
        return true;
      });
    }

    function onInputManualJadiRekapNilai(noAbsen, mapelNama, inputEl) {
      const rawStr = String(inputEl.value || '').trim();
      let parsedVal = null;

      if (rawStr !== '') {
        let num = Number(rawStr);
        if (!isNaN(num)) {
          if (num < 0) { num = 0; inputEl.value = '0'; }
          if (num > 100) { num = 100; inputEl.value = '100'; }
          parsedVal = roundNilai1Desimal(num);
        }
      }

      if (!rekapUiState.manualJadiDraft) {
        rekapUiState.manualJadiDraft = {};
      }
      if (!rekapUiState.manualJadiDraft[noAbsen]) {
        rekapUiState.manualJadiDraft[noAbsen] = {};
      }
      rekapUiState.manualJadiDraft[noAbsen][mapelNama] = parsedVal;
      rekapUiState.hasUnsavedChanges = true;
      inputEl.classList.toggle('has-val', parsedVal !== null);

      const matriks = hitungMatriksRekapNilaiOlahan();
      const rowData = matriks.muridRows.find(x => String(x.noAbsen) === String(noAbsen));
      if (!rowData) return;

      const cInfo = rowData.nilaiByMapel[mapelNama] || {};
      inputEl.classList.toggle('is-remedial', cInfo.jadi !== null && !cInfo.tuntas);
      inputEl.classList.toggle('is-tuntas', cInfo.jadi !== null && cInfo.tuntas);

      const safeAbsen = CSS.escape(String(noAbsen));
      const cellJmlEl = document.querySelector(`[data-rekap-jml="${safeAbsen}"]`);
      if (cellJmlEl) {
        cellJmlEl.textContent = rowData.mapelTerisi > 0 ? rowData.jumlahOlahan.toFixed(1) : '-';
      }

      const cellAvgEl = document.querySelector(`[data-rekap-avg="${safeAbsen}"]`);
      if (cellAvgEl) {
        cellAvgEl.textContent = rowData.rataRata !== null ? rowData.rataRata.toFixed(1) : '-';
      }

      const cellStatEl = document.querySelector(`[data-rekap-stat="${safeAbsen}"]`);
      if (cellStatEl) {
        cellStatEl.innerHTML = buildBadgeStatusKetuntasanRekap(rowData);
      }

      (matriks.mapelList || []).forEach(mp => {
        const st = matriks.statistikPerMapel[mp.nama] || {};
        const fJadiEl = document.querySelector(`[data-rekap-foot-jadi="${CSS.escape(mp.nama)}"]`);
        if (fJadiEl) {
          fJadiEl.textContent = st.rataRataJadi !== null ? st.rataRataJadi.toFixed(1) : '-';
        }
      });

      const unsavedBadge = document.getElementById('rekapUnsavedBadge');
      if (unsavedBadge) unsavedBadge.style.display = 'inline-flex';
    }

    function buildBadgeStatusKetuntasanRekap(rowData) {
      if (rowData.statusKode === 'TUNTAS_SEMUA') {
        return `<span class="badge badge-online" title="Semua mata pelajaran mencapai KKTP">✔ ${escapeHtml(rowData.statusKetuntasan)}</span>`;
      }
      if (rowData.statusKode === 'TUNTAS_SEBAGIAN') {
        return `<span class="badge badge-info" title="Semua mapel yang sudah diikuti tuntas">◐ ${escapeHtml(rowData.statusKetuntasan)}</span>`;
      }
      if (rowData.statusKode === 'REMEDIAL') {
        const detailMapel = (rowData.belumTuntasList || []).join(', ');
        return `<span class="badge badge-offline" title="Mapel belum tuntas: ${escapeHtml(detailMapel)}">⚠ ${escapeHtml(rowData.statusKetuntasan)}</span>`;
      }
      return `<span class="badge" style="background:#f1f5f9; color:#64748b;">— Belum Ada Nilai</span>`;
    }

    function simpanRekapNilaiOlahanKeServer() {
      if (rekapUiState.saving) return;
      rekapUiState.saving = true;
      renderTabRekapNilai();

      const payload = {
        kktp: rekapUiState.kktp,
        modeAturan: rekapUiState.modeAturan,
        perbaikanByAbsen: rekapUiState.perbaikanDraft,
        manualJadiByAbsen: rekapUiState.manualJadiDraft || {}
      };

      google.script.run
        .withSuccessHandler(res => {
          rekapUiState.saving = false;
          if (!res || !res.success) {
            renderTabRekapNilai();
            bukaDialogCbt({
              type: 'error',
              title: 'Gagal Menyimpan Olahan Nilai',
              message: (res && res.message) ? res.message : 'Terjadi kendala saat menyimpan ke sheet Rekap_Nilai_Olahan.',
              confirmText: 'Tutup'
            });
            return;
          }

          rekapUiState.hasUnsavedChanges = false;
          rekapUiState.lastSavedInfo = res.lastSavedInfo || '';
          rekapUiState.baseRows = res.rows || [];
          hitungMatriksRekapNilaiOlahan();
          renderTabRekapNilai();

          bukaDialogCbt({
            type: 'success',
            title: 'Olahan Nilai Tersimpan',
            message: 'Seluruh nilai perbaikan dan hasil nilai olahan lintas mata pelajaran berhasil disimpan ke sheet Rekap_Nilai_Olahan.',
            confirmText: 'OK'
          });
        })
        .withFailureHandler(err => {
          rekapUiState.saving = false;
          renderTabRekapNilai();
          bukaDialogCbt({
            type: 'error',
            title: 'Gangguan Koneksi',
            message: err.message,
            confirmText: 'Tutup'
          });
        })
        .saveRekapNilaiOlahan(payload);
    }

    function buildRekapNilaiTbodyHtml(matriks) {
      const mapelList = matriks.mapelList || [];
      const isLengkap = rekapUiState.viewMode === 'LENGKAP';
      const isManualMode = matriks.modeAturan === 'MANUAL_GURU';
      const filteredRows = filterMuridRekapNilai(matriks.muridRows || []);

      if (filteredRows.length === 0) {
        const totalCols = 6 + (mapelList.length * (isLengkap ? 3 : 1));
        return `<tr><td colspan="${totalCols}" style="padding:28px; color:var(--muted);">Tidak ada data murid yang sesuai dengan filter pencarian.</td></tr>`;
      }

      return filteredRows.map(r => {
        const nisnVal = r.username || r.nisn || '-';
        const cellsMapelHtml = mapelList.map((mp, idx) => {
          const bgCls = idx % 2 === 0 ? 'rekap-mapel-group-even' : 'rekap-mapel-group-odd';
          const c = (r.nilaiByMapel && r.nilaiByMapel[mp.nama]) || {};
          const mText = c.murni !== null && c.murni !== undefined ? c.murni.toFixed(1) : '-';
          const pText = c.perbaikan !== null && c.perbaikan !== undefined ? c.perbaikan.toFixed(1) : '-';
          const riwayatPerbaikanTitle = (Array.isArray(c.riwayatPerbaikan) && c.riwayatPerbaikan.length > 0)
            ? `Nilai tertinggi dari ${c.riwayatPerbaikan.length}x perbaikan (${c.riwayatPerbaikan.map((v, i) => 'Perbaikan ' + (i + 1) + ': ' + Number(v).toFixed(1)).join(', ')})`
            : 'Nilai Perbaikan otomatis dari sistem CBT (Read-Only)';
          const nText = c.jadi !== null && c.jadi !== undefined ? c.jadi.toFixed(1) : '-';
          const jadiStatusCls = c.jadi !== null && c.jadi !== undefined
            ? (c.tuntas ? 'is-tuntas' : 'is-remedial')
            : '';

          const manualValStr = (c.manualJadi !== null && c.manualJadi !== undefined)
            ? String(c.manualJadi)
            : (c.jadi !== null && c.jadi !== undefined ? String(c.jadi) : '');

          const cellJadiHtml = isManualMode
            ? `<td class="${bgCls}">
                <input type="number" step="0.1" min="0" max="100"
                  class="rekap-input-perbaikan ${jadiStatusCls} ${c.manualJadi !== null && c.manualJadi !== undefined ? 'has-val' : ''}"
                  style="font-weight:800; width:64px; text-align:center;"
                  data-rekap-jadi="${escapeHtml(r.noAbsen)}|${escapeHtml(mp.nama)}"
                  value="${escapeHtml(manualValStr)}"
                  placeholder="-"
                  aria-label="Nilai Jadi Manual ${escapeHtml(r.nama)} - ${escapeHtml(mp.nama)}"
                  oninput="onInputManualJadiRekapNilai('${escapeJsAttr(r.noAbsen)}', '${escapeJsAttr(mp.nama)}', this)" />
              </td>`
            : `<td class="${bgCls} rekap-cell-jadi ${jadiStatusCls}" data-rekap-jadi="${escapeHtml(r.noAbsen)}|${escapeHtml(mp.nama)}">${nText}</td>`;

          if (!isLengkap) {
            return cellJadiHtml;
          }

          return `
            <td class="${bgCls}" style="color:#475569;">${mText}</td>
            <td class="${bgCls}" style="color:${pText !== '-' ? '#b45309' : '#94a3b8'}; font-weight:${pText !== '-' ? '700' : '400'};" title="${escapeHtml(riwayatPerbaikanTitle)}">${pText}</td>
            ${cellJadiHtml}`;
        }).join('');

        return `
          <tr>
            <td class="rekap-sticky-no" style="font-weight:700;">${escapeHtml(r.noAbsen)}</td>
            <td class="rekap-sticky-nisn" style="font-family:monospace; font-size:0.82rem; color:#334155; text-align:center; white-space:nowrap;">${escapeHtml(nisnVal)}</td>
            <td class="rekap-sticky-nama" style="font-weight:700;" title="${escapeHtml(r.nama)}">
              ${escapeHtml(r.nama)}
              ${r.isAbk ? '<span class="badge badge-abk" style="font-size:0.65rem; padding:1px 6px; margin-left:4px;">ABK</span>' : ''}
            </td>
            ${cellsMapelHtml}
            <td style="font-weight:700; background:#fffbeb;" data-rekap-jml="${escapeHtml(r.noAbsen)}">${r.mapelTerisi > 0 ? r.jumlahOlahan.toFixed(1) : '-'}</td>
            <td style="font-weight:800; color:var(--primary-dark); background:#eff6ff;" data-rekap-avg="${escapeHtml(r.noAbsen)}">${r.rataRata !== null ? r.rataRata.toFixed(1) : '-'}</td>
            <td data-rekap-stat="${escapeHtml(r.noAbsen)}">${buildBadgeStatusKetuntasanRekap(r)}</td>
          </tr>`;
      }).join('');
    }

    function onFilterRekapNilaiChange() {
      const searchEl = document.getElementById('rekapSearchInput');
      const statusEl = document.getElementById('rekapStatusFilter');
      if (searchEl) rekapUiState.searchQuery = searchEl.value;
      if (statusEl) rekapUiState.statusFilter = statusEl.value;

      // Perbarui <tbody> saja agar fokus dan posisi kursor pada kotak pencarian tidak pernah hilang
      const tbodyEl = document.getElementById('rekapMatrixTbody');
      if (tbodyEl) {
        const matriks = hitungMatriksRekapNilaiOlahan();
        tbodyEl.innerHTML = buildRekapNilaiTbodyHtml(matriks);
        return;
      }
      renderTabRekapNilai();
    }

    function renderTabRekapNilai() {
      const container = document.getElementById('proctorContentContainer');

      if (!rekapUiState.loaded && !rekapUiState.loading) {
        muatDataRekapNilaiOlahan(false);
        return;
      }

      if (rekapUiState.loading && !rekapUiState.loaded) {
        container.innerHTML = `
          <div class="card" style="text-align:center; padding:42px 24px;">
            <div class="refresh-spinner-ring"></div>
            <div style="font-weight:800; color:var(--primary-dark); font-size:1rem;">Menarik Rekapitulasi Nilai Lintas Mata Pelajaran...</div>
            <div style="font-size:0.84rem; color:var(--muted); margin-top:4px;">Menggabungkan daftar peserta, nilai murni CBT terbaru, dan data olahan perbaikan.</div>
          </div>`;
        return;
      }

      const matriks = hitungMatriksRekapNilaiOlahan();
      const mapelList = matriks.mapelList || [];
      const kktpVal = matriks.kktp;
      const isLengkap = rekapUiState.viewMode === 'LENGKAP';
      const isManualMode = matriks.modeAturan === 'MANUAL_GURU';

      // Header Tingkat 1 (Nama Mata Pelajaran)
      const thGroupMapelHtml = mapelList.map((mp, idx) => {
        const cls = idx % 2 === 0 ? 'rekap-th-group-even' : 'rekap-th-group-odd';
        const colspan = isLengkap ? 3 : 1;
        return `<th colspan="${colspan}" class="${cls}" title="${escapeHtml(mp.nama)}">${escapeHtml(mp.nama)}</th>`;
      }).join('');

      // Header Tingkat 2 (Sub-kolom Murni, Perbaikan, Nilai Jadi)
      const thSubMapelHtml = mapelList.map((mp, idx) => {
        const bgCls = idx % 2 === 0 ? 'rekap-mapel-group-even' : 'rekap-mapel-group-odd';
        if (!isLengkap) {
          return `<th class="${bgCls}" style="min-width:68px;">Nilai Jadi</th>`;
        }
        return `
          <th class="${bgCls}" style="min-width:54px;" title="Nilai Murni Ujian Utama">Murni</th>
          <th class="${bgCls}" style="min-width:72px;" title="Nilai Tertinggi Perbaikan CBT (Otomatis &amp; Terkunci / Read-Only)">🔒 Perbaikan</th>
          <th class="${bgCls}" style="min-width:58px;" title="Hasil Nilai Olahan${isManualMode ? ' (Dapat diubah manual oleh Guru)' : ''}">Jadi</th>`;
      }).join('');

      const tbodyHtml = buildRekapNilaiTbodyHtml(matriks);

      // Baris Footer Rata-rata Kelas per Mapel
      const tfootCellsHtml = mapelList.map(mp => {
        const st = matriks.statistikPerMapel[mp.nama] || {};
        const avgM = st.rataRataMurni !== null ? st.rataRataMurni.toFixed(1) : '-';
        const avgN = st.rataRataJadi !== null ? st.rataRataJadi.toFixed(1) : '-';
        if (!isLengkap) {
          return `<td data-rekap-foot-jadi="${escapeHtml(mp.nama)}">${avgN}</td>`;
        }
        return `
          <td style="color:#475569;">${avgM}</td>
          <td>—</td>
          <td data-rekap-foot-jadi="${escapeHtml(mp.nama)}">${avgN}</td>`;
      }).join('');

      const avgKelasStr = matriks.statistikKlasikal.rataRataKelas !== null
        ? matriks.statistikKlasikal.rataRataKelas.toFixed(1)
        : '-';

      container.innerHTML = `
        <div class="card">
          <div style="display:flex; flex-wrap:wrap; align-items:flex-start; justify-content:space-between; gap:12px; margin-bottom:14px;">
            <div>
              <h3 style="margin:0 0 4px; color:var(--primary-dark); font-size:1.1rem;">📋 Rekapitulasi Nilai Lintas Mata Pelajaran &amp; Olahan Perbaikan</h3>
              <div style="font-size:0.82rem; color:var(--muted);">
                KKTP Sekolah: <strong>${kktpVal}</strong> • Total Peserta: <strong>${matriks.statistikKlasikal.totalMurid}</strong> • Mapel Aktif: <strong>${mapelList.length}</strong>
                ${rekapUiState.lastSavedInfo ? ` • Tersimpan: <strong>${escapeHtml(rekapUiState.lastSavedInfo)}</strong>` : ''}
              </div>
            </div>
            <div style="display:flex; flex-wrap:wrap; align-items:center; gap:6px;">
              <span id="rekapUnsavedBadge" class="badge" style="display:${rekapUiState.hasUnsavedChanges ? 'inline-flex' : 'none'}; background:#fef3c7; color:#92400e; border:1px solid #f59e0b;">
                ● Ada perubahan belum disimpan
              </span>
              <span class="badge badge-online">Tuntas Semua: ${matriks.statistikKlasikal.tuntasSemuaCount}</span>
              <span class="badge badge-offline">Remedial: ${matriks.statistikKlasikal.perluRemedialCount}</span>
            </div>
          </div>

          <!-- PANEL KONTROL ATURAN OLAHAN, MODE TAMPILAN, TOMBOL AKSI & PENCARIAN -->
          <div class="rekap-control-panel">
            <!-- Baris 1: 2 Dropdown Aturan & Tampilan Bersebelahan -->
            <div style="display:flex; flex-wrap:wrap; align-items:flex-end; gap:12px;">
              <div style="flex:1; min-width:255px;">
                <label for="rekapModeAturanSelect" style="display:block; font-size:0.74rem; font-weight:800; color:#475569; text-transform:uppercase; margin-bottom:5px;">
                  1. Aturan Perhitungan Nilai Jadi (N)
                </label>
                <select id="rekapModeAturanSelect" class="form-control" style="width:100%; padding:7px 10px; font-size:0.82rem; font-weight:700;"
                  onchange="ubahModeAturanRekapNilai(this.value)">
                  <option value="MAX_BEST" ${matriks.modeAturan === 'MAX_BEST' ? 'selected' : ''}>Opsi 1: Nilai Terbaik — Max(Murni, Perbaikan)</option>
                  <option value="CAP_KKTP" ${matriks.modeAturan === 'CAP_KKTP' ? 'selected' : ''}>Opsi 2: Batas Maksimal KKTP (${kktpVal})</option>
                  <option value="MANUAL_GURU" ${matriks.modeAturan === 'MANUAL_GURU' ? 'selected' : ''}>Opsi 3: Olahan Manual Guru</option>
                </select>
              </div>

              <div style="flex:1; min-width:240px;">
                <label for="rekapViewModeSelect" style="display:block; font-size:0.74rem; font-weight:800; color:#475569; text-transform:uppercase; margin-bottom:5px;">
                  2. Filter Tampilan Tabel
                </label>
                <select id="rekapViewModeSelect" class="form-control" style="width:100%; padding:7px 10px; font-size:0.82rem; font-weight:700;"
                  onchange="ubahViewModeRekapNilai(this.value)">
                  <option value="LENGKAP" ${isLengkap ? 'selected' : ''}>Mode Lengkap (Murni + Perbaikan + Jadi)</option>
                  <option value="RINGKAS" ${!isLengkap ? 'selected' : ''}>Mode Ringkas (Nilai Jadi Saja)</option>
                </select>
              </div>
            </div>

            <!-- Baris 2: Baris Tombol Aksi Utama -->
            <div style="display:flex; flex-wrap:wrap; align-items:center; gap:8px; padding-top:10px; border-top:1px dashed #cbd5e1;">
              <button type="button" class="btn btn-primary btn-sm" id="btnSimpanRekapNilai"
                ${rekapUiState.saving ? 'disabled' : ''} onclick="simpanRekapNilaiOlahanKeServer()">
                ${rekapUiState.saving ? '⏳ Menyimpan...' : '💾 Simpan Olahan Nilai'}
              </button>
              <button type="button" class="btn btn-outline btn-sm" id="btnSyncMurniRekap"
                ${rekapUiState.syncingMurni ? 'disabled' : ''} onclick="sinkronkanNilaiMurniRekapNilai()">
                ${rekapUiState.syncingMurni ? '⏳ Menyinkronkan...' : '🔄 Sinkronkan Nilai Murni Terbaru'}
              </button>
              <button type="button" class="btn btn-success btn-sm" onclick="unduhExcelRekapNilai()">
                📥 Unduh Excel Rekap Nilai
              </button>
              <button type="button" class="btn btn-warning btn-sm" onclick="cetakRekapNilai()">
                🖨 Cetak Rekap
              </button>
            </div>

            <!-- Baris 3: Baris Pencarian & Filter Status Menempel Tepat di Atas Tabel -->
            <div style="display:flex; flex-wrap:wrap; align-items:center; justify-content:space-between; gap:8px; padding-top:10px; border-top:1px dashed #cbd5e1;">
              <div style="display:flex; flex-wrap:wrap; align-items:center; gap:8px;">
                <input type="text"
                  id="rekapSearchInput"
                  name="rekap_filter_search_query"
                  class="form-control"
                  style="width:255px; padding:6px 10px; font-size:0.82rem;"
                  autocomplete="off"
                  autocorrect="off"
                  autocapitalize="off"
                  spellcheck="false"
                  readonly
                  onfocus="this.removeAttribute('readonly')"
                  placeholder="🔍 Cari Absen / NISN / Nama..."
                  value="${escapeHtml(rekapUiState.searchQuery)}"
                  oninput="onFilterRekapNilaiChange()" />
                <select id="rekapStatusFilter" class="form-control" style="width:auto; padding:6px 10px; font-size:0.82rem; font-weight:700;"
                  onchange="onFilterRekapNilaiChange()">
                  <option value="ALL" ${rekapUiState.statusFilter === 'ALL' ? 'selected' : ''}>Semua Peserta (${matriks.muridRows.length})</option>
                  <option value="REMEDIAL" ${rekapUiState.statusFilter === 'REMEDIAL' ? 'selected' : ''}>Perlu Remedial (${matriks.statistikKlasikal.perluRemedialCount})</option>
                  <option value="TUNTAS" ${rekapUiState.statusFilter === 'TUNTAS' ? 'selected' : ''}>Sudah Tuntas</option>
                </select>
              </div>
              <div style="font-size:0.75rem; color:var(--muted);">
                Ketik angka <strong>Absen / NISN</strong> (pencocokan tepat) atau <strong>Nama</strong> peserta
              </div>
            </div>
          </div>

          <!-- TABEL MATRIKS LINTAS MATA PELAJARAN -->
          <div class="rekap-matrix-wrap">
            <table class="rekap-table">
              <thead>
                <tr>
                  <th rowspan="2" class="rekap-sticky-no">No</th>
                  <th rowspan="2" class="rekap-sticky-nisn" style="min-width:105px;">NISN</th>
                  <th rowspan="2" class="rekap-sticky-nama">Nama Peserta Didik</th>
                  ${thGroupMapelHtml}
                  <th rowspan="2" style="background:#b45309; min-width:86px;">Jumlah<br>Olahan</th>
                  <th rowspan="2" style="background:#0a355c; min-width:82px;">Rata-rata<br>Murid</th>
                  <th rowspan="2" style="background:#1e293b; min-width:155px;">Status Ketuntasan</th>
                </tr>
                <tr>
                  ${thSubMapelHtml}
                </tr>
              </thead>
              <tbody id="rekapMatrixTbody">
                ${tbodyHtml}
              </tbody>
              <tfoot>
                <tr class="rekap-tfoot-row">
                  <td colspan="3" class="rekap-sticky-no" style="text-align:right; padding-right:12px;">RATA-RATA KELAS</td>
                  ${tfootCellsHtml}
                  <td>—</td>
                  <td style="color:var(--primary-dark);">${avgKelasStr}</td>
                  <td>KKTP: ${kktpVal}</td>
                </tr>
              </tfoot>
            </table>
          </div>
        </div>
      `;

      // Cegah pengisian otomatis NIP oleh pengelola sandi browser saat query kosong
      if (!rekapUiState.searchQuery) {
        setTimeout(() => {
          const inp = document.getElementById('rekapSearchInput');
          if (inp && document.activeElement !== inp && !rekapUiState.searchQuery) {
            inp.value = '';
          }
        }, 40);
      }
    }

    function unduhExcelRekapNilai() {
      const matriks = hitungMatriksRekapNilaiOlahan();
      const mapelList = matriks.mapelList || [];
      const isLengkap = rekapUiState.viewMode === 'LENGKAP';
      const labelAturan = matriks.modeAturan === 'CAP_KKTP'
        ? 'Opsi 2: Batas Maksimal KKTP (' + matriks.kktp + ')'
        : (matriks.modeAturan === 'MANUAL_GURU'
          ? 'Opsi 3: Olahan Manual Guru'
          : 'Opsi 1: Nilai Terbaik Max(Murni, Perbaikan)');

      const aoa = [
        ['REKAPITULASI NILAI LINTAS MATA PELAJARAN — ' + String(schoolBranding.namaSekolah || 'SD 3 JOJO').toUpperCase()],
        ['KKTP: ' + matriks.kktp + ' | Aturan Olahan: ' + labelAturan + ' | Mode Tampilan: ' + (isLengkap ? 'Lengkap (M, P, Jadi)' : 'Ringkas (Nilai Jadi)')],
        []
      ];

      const rowHead1 = ['No. Absen', 'NISN', 'Nama Peserta Didik'];
      const rowHead2 = ['', '', ''];

      mapelList.forEach(mp => {
        if (isLengkap) {
          rowHead1.push(mp.nama, '', '');
          rowHead2.push('Murni', 'Perbaikan', 'Nilai Jadi');
        } else {
          rowHead1.push(mp.nama);
          rowHead2.push('Nilai Jadi');
        }
      });

      rowHead1.push('Jumlah Nilai Olahan', 'Rata-rata Murid', 'Status Ketuntasan');
      rowHead2.push('', '', '');
      aoa.push(rowHead1, rowHead2);

      (matriks.muridRows || []).forEach(r => {
        const line = [r.noAbsen, r.username || r.nisn || '', r.nama];
        mapelList.forEach(mp => {
          const c = (r.nilaiByMapel && r.nilaiByMapel[mp.nama]) || {};
          if (isLengkap) {
            line.push(
              c.murni !== null ? c.murni : '',
              c.perbaikan !== null ? c.perbaikan : '',
              c.jadi !== null ? c.jadi : ''
            );
          } else {
            line.push(c.jadi !== null ? c.jadi : '');
          }
        });
        line.push(
          r.mapelTerisi > 0 ? r.jumlahOlahan : '',
          r.rataRata !== null ? r.rataRata : '',
          r.statusKetuntasan
        );
        aoa.push(line);
      });

      // Baris rata-rata kelas di bawah tabel
      const footLine = ['', '', 'RATA-RATA KELAS'];
      mapelList.forEach(mp => {
        const st = matriks.statistikPerMapel[mp.nama] || {};
        if (isLengkap) {
          footLine.push(
            st.rataRataMurni !== null ? st.rataRataMurni : '',
            '',
            st.rataRataJadi !== null ? st.rataRataJadi : ''
          );
        } else {
          footLine.push(st.rataRataJadi !== null ? st.rataRataJadi : '');
        }
      });
      footLine.push('', matriks.statistikKlasikal.rataRataKelas !== null ? matriks.statistikKlasikal.rataRataKelas : '', '');
      aoa.push(footLine);

      const safeSchool = String(schoolBranding.namaSekolah || 'SD_3_Jojo').replace(/[^a-zA-Z0-9]/g, '_');
      const fileName = `Rekap_Nilai_Olahan_${safeSchool}_${new Date().toISOString().slice(0, 10)}.xlsx`;

      if (typeof XLSX !== 'undefined' && XLSX.utils) {
        const wb = XLSX.utils.book_new();
        const ws = XLSX.utils.aoa_to_sheet(aoa);
        XLSX.utils.book_append_sheet(wb, ws, 'Rekap_Nilai_Olahan');
        XLSX.writeFile(wb, fileName);
      } else {
        const csvContent = aoa.map(row => row.map(v => '"' + String(v ?? '').replace(/"/g, '""') + '"').join(',')).join('\n');
        const blob = new Blob(['\uFEFF' + csvContent], { type: 'text/csv;charset=utf-8;' });
        const link = document.createElement('a');
        link.href = URL.createObjectURL(blob);
        link.download = fileName.replace(/\.xlsx$/, '.csv');
        link.click();
      }
    }

    function cetakRekapNilai() {
      const matriks = hitungMatriksRekapNilaiOlahan();
      const mapelList = matriks.mapelList || [];
      const isLengkap = rekapUiState.viewMode === 'LENGKAP';
      const cfg = (proctorState.data && proctorState.data.config) || {};
      const labelAturan = matriks.modeAturan === 'CAP_KKTP'
        ? 'Opsi 2: Batas Maksimal KKTP (' + matriks.kktp + ')'
        : (matriks.modeAturan === 'MANUAL_GURU'
          ? 'Opsi 3: Olahan Manual Guru'
          : 'Opsi 1: Nilai Terbaik Max(Murni, Perbaikan)');

      const thGroup = mapelList.map(mp =>
        `<th colspan="${isLengkap ? 3 : 1}" style="border:1px solid #334155; padding:5px; background:#e2e8f0; text-align:center;">${escapeHtml(mp.nama)}</th>`
      ).join('');

      const thSub = mapelList.map(() => isLengkap
        ? `<th style="border:1px solid #334155; padding:4px; font-size:8.5pt;">M</th><th style="border:1px solid #334155; padding:4px; font-size:8.5pt;">P</th><th style="border:1px solid #334155; padding:4px; font-size:8.5pt;">Jadi</th>`
        : `<th style="border:1px solid #334155; padding:4px; font-size:8.5pt;">Nilai Jadi</th>`
      ).join('');

      const bodyRows = (matriks.muridRows || []).map(r => {
        const cols = mapelList.map(mp => {
          const c = (r.nilaiByMapel && r.nilaiByMapel[mp.nama]) || {};
          const mTxt = c.murni !== null ? c.murni.toFixed(1) : '-';
          const pTxt = c.perbaikan !== null ? c.perbaikan.toFixed(1) : '-';
          const nTxt = c.jadi !== null ? c.jadi.toFixed(1) : '-';
          const warnStyle = (c.jadi !== null && !c.tuntas) ? 'background:#fee2e2; color:#991b1b; font-weight:800;' : 'font-weight:800;';

          if (!isLengkap) {
            return `<td style="border:1px solid #334155; padding:4px; text-align:center; ${warnStyle}">${nTxt}</td>`;
          }
          return `
            <td style="border:1px solid #334155; padding:4px; text-align:center;">${mTxt}</td>
            <td style="border:1px solid #334155; padding:4px; text-align:center;">${pTxt}</td>
            <td style="border:1px solid #334155; padding:4px; text-align:center; ${warnStyle}">${nTxt}</td>`;
        }).join('');

        return `
          <tr>
            <td style="border:1px solid #334155; padding:4px; text-align:center;">${escapeHtml(r.noAbsen)}</td>
            <td style="border:1px solid #334155; padding:4px; text-align:center; font-family:monospace;">${escapeHtml(r.username || r.nisn || '-')}</td>
            <td style="border:1px solid #334155; padding:4px 6px;">${escapeHtml(r.nama)}</td>
            ${cols}
            <td style="border:1px solid #334155; padding:4px; text-align:center; font-weight:700;">${r.mapelTerisi > 0 ? r.jumlahOlahan.toFixed(1) : '-'}</td>
            <td style="border:1px solid #334155; padding:4px; text-align:center; font-weight:800;">${r.rataRata !== null ? r.rataRata.toFixed(1) : '-'}</td>
            <td style="border:1px solid #334155; padding:4px 6px; font-size:8.5pt;">${escapeHtml(r.statusKetuntasan)}</td>
          </tr>`;
      }).join('');

      const printBox = document.getElementById('printOnlyContainer');
      printBox.innerHTML = `
        <div style="font-family:Arial, sans-serif; color:#0f172a; padding:8px;">
          <div class="kop-cetak">
            <img src="${escapeHtml(schoolBranding.logoUrl)}" alt="Logo" />
            <div>
              <div style="font-size:14pt; font-weight:800; text-transform:uppercase;">${escapeHtml(schoolBranding.namaSekolah)}</div>
              <div style="font-size:9.5pt; color:#334155;">${escapeHtml(schoolBranding.alamatSekolah)}</div>
              <div style="font-size:11pt; font-weight:800; margin-top:4px;">DAFTAR REKAPITULASI NILAI LINTAS MATA PELAJARAN</div>
            </div>
          </div>

          <div style="font-size:9pt; margin-bottom:10px; display:flex; justify-content:space-between; flex-wrap:wrap; gap:8px;">
            <span><strong>Kelas / Fase:</strong> ${escapeHtml(cfg.Kelas_Fase || '-')} • <strong>Tahun Ajaran:</strong> ${escapeHtml(cfg.Tahun_Ajaran || '-')}</span>
            <span><strong>KKTP:</strong> ${matriks.kktp} • <strong>Aturan:</strong> ${escapeHtml(labelAturan)}</span>
          </div>

          <table style="width:100%; border-collapse:collapse; font-size:9pt;">
            <thead>
              <tr>
                <th rowspan="2" style="border:1px solid #334155; padding:5px; background:#e2e8f0;">No</th>
                <th rowspan="2" style="border:1px solid #334155; padding:5px; background:#e2e8f0;">NISN</th>
                <th rowspan="2" style="border:1px solid #334155; padding:5px; background:#e2e8f0; text-align:left;">Nama Peserta Didik</th>
                ${thGroup}
                <th rowspan="2" style="border:1px solid #334155; padding:5px; background:#e2e8f0;">Jumlah</th>
                <th rowspan="2" style="border:1px solid #334155; padding:5px; background:#e2e8f0;">Rata-rata</th>
                <th rowspan="2" style="border:1px solid #334155; padding:5px; background:#e2e8f0;">Status Ketuntasan</th>
              </tr>
              <tr>${thSub}</tr>
            </thead>
            <tbody>${bodyRows}</tbody>
          </table>

          <div style="margin-top:22px; display:flex; justify-content:space-between; font-size:9.5pt; page-break-inside:avoid;">
            <div style="width:42%; text-align:center;">
              <div>Mengetahui,<br>Kepala ${escapeHtml(schoolBranding.namaSekolah)}</div>
              <div style="height:54px;"></div>
              <div><strong>( ........................................ )</strong></div>
            </div>
            <div style="width:42%; text-align:center;">
              <div>Kudus, ${escapeHtml(new Date().toLocaleDateString('id-ID', { day: 'numeric', month: 'long', year: 'numeric' }))}<br>Guru Kelas / Proktor Asesmen</div>
              <div style="height:54px;"></div>
              <div><strong>${escapeHtml((proctorState.proctor && proctorState.proctor.nama) || '........................................')}</strong></div>
            </div>
          </div>
        </div>
      `;

      window.print();
    }

    // =========================================================
    // MODUL TARAF SERAP (FORMAT BLANGKO RESMI INSTANSI)
    // =========================================================
    let tarafSerapUiState = {
      initialized: false,
      jenisAsesmen: '',
      semester: 'SEMESTER GASAL',
      tahunAjaran: '',
      kotaTanggal: '',
      namaKepsek: 'NURCHOLIS, S.Pd.SD',
      nipKepsek: 'NIP. 19820107 201101 1 005',
      jabatanGuru: 'Guru Kelas VI (enam)',
      namaGuru: 'Fachrul Tri Hidayatullah, S.Pd.',
      nipGuru: 'NIP. 19940227 201903 1 013'
    };

    function getTanggalIndonesiaHariIni() {
      const bulanIndo = [
        'Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni',
        'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember'
      ];
      const now = new Date();
      return now.getDate() + ' ' + bulanIndo[now.getMonth()] + ' ' + now.getFullYear();
    }

    function initDefaultTarafSerapConfig() {
      const cfg = (proctorState.data && proctorState.data.config) || {};
      if (!tarafSerapUiState.initialized) {
        const rawJudul = String(cfg.Judul_Ujian || '').trim();
        tarafSerapUiState.jenisAsesmen = rawJudul
          ? rawJudul.toUpperCase()
          : 'SUMATIF TENGAH SEMESTER (STS) GANJIL';

        const rawTa = String(cfg.Tahun_Ajaran || '2026/2027')
          .replace(/^tahun\s*ajaran\s*/i, '')
          .trim();
        tarafSerapUiState.tahunAjaran = rawTa || '2026/2027';
        tarafSerapUiState.kotaTanggal = 'Kudus, ' + getTanggalIndonesiaHariIni();
        tarafSerapUiState.initialized = true;
      }
    }

    function formatDesimalId2(num) {
      if (num === null || num === undefined || isNaN(Number(num))) return '-';
      return Number(num).toFixed(2).replace('.', ',');
    }

    function formatRataIntervalTarafSerap(num) {
      if (num === null || num === undefined || isNaN(Number(num))) return '0';
      if (Math.abs(num) < 1e-9) return '0';
      if (Math.abs(num - Math.round(num)) < 1e-9) return String(Math.round(num));
      return Number(num).toFixed(2).replace('.', ',');
    }

    function isMapelMuatanLokal(mp) {
      const kel = String((mp && mp.kelompok) || '').trim();
      const nama = String((mp && mp.nama) || '').trim();
      return /muatan\s*lokal|mulok/i.test(kel) ||
             /bahasa\s*jawa|basa\s*jawa|\bbtq\b|muatan\s*lokal|mulok/i.test(nama);
    }

    function hitungStatistikTarafSerapMapel(mpNama, muridRows) {
      const bins = [0, 0, 0, 0, 0, 0, 0, 0, 0, 0];
      let jumlahSiswa = 0;
      let sumNilai = 0;

      (muridRows || []).forEach(r => {
        const cell = r.nilaiByMapel && r.nilaiByMapel[mpNama];
        if (!cell || cell.jadi === null || cell.jadi === undefined || isNaN(Number(cell.jadi))) return;

        const nilaiJadi = Number(cell.jadi);
        jumlahSiswa++;
        sumNilai += nilaiJadi;

        const bulat = Math.max(0, Math.min(100, Math.round(nilaiJadi)));
        const idxBin = bulat <= 10 ? 0 : Math.floor((bulat - 1) / 10);
        bins[idxBin]++;
      });

      const rataRata = jumlahSiswa > 0 ? (sumNilai / jumlahSiswa) : null;
      return {
        jumlahSiswa: jumlahSiswa,
        trgtPersen: '100%',
        pTgPersen: '100%',
        bins: bins,
        rataRata: rataRata,
        rataRataStr: rataRata !== null ? formatDesimalId2(rataRata) : '-',
        ptsStr: rataRata !== null ? (formatDesimalId2(rataRata) + '%') : '-',
        ket: ''
      };
    }

    function susunDataTabelTarafSerap() {
      const matriks = rekapNilaiOlahan || hitungMatriksRekapNilaiOlahan();
      const mapelList = matriks.mapelList || [];
      const muridRows = matriks.muridRows || [];

      const regulerList = [];
      const mulokList = [];

      mapelList.forEach(mp => {
        if (isMapelMuatanLokal(mp)) mulokList.push(mp);
        else regulerList.push(mp);
      });

      const displayRows = [];
      const activeStats = [];

      // 1. Mata Pelajaran Reguler (1, 2, 3, ...)
      regulerList.forEach((mp, idx) => {
        const stat = hitungStatistikTarafSerapMapel(mp.nama, muridRows);
        displayRows.push({
          rowType: 'REGULER',
          noLabel: String(idx + 1),
          mapelLabel: mp.nama,
          stat: stat
        });
        if (stat.jumlahSiswa > 0) activeStats.push(stat);
      });

      // 2. Pengelompokan Muatan Lokal di nomor terakhir (jika ada)
      if (mulokList.length > 0) {
        const noMulok = String(regulerList.length + 1);
        displayRows.push({
          rowType: 'MULOK_HEADER',
          noLabel: noMulok,
          mapelLabel: 'Muatan Lokal',
          stat: null
        });

        const hurufSub = 'abcdefghijklmnopqrstuvwxyz';
        const totalSubBaris = Math.max(3, mulokList.length);
        for (let i = 0; i < totalSubBaris; i++) {
          const prefixHuruf = (hurufSub[i] || String(i + 1)) + '. ';
          if (i < mulokList.length) {
            const mpMulok = mulokList[i];
            const statMulok = hitungStatistikTarafSerapMapel(mpMulok.nama, muridRows);
            displayRows.push({
              rowType: 'MULOK_ITEM',
              noLabel: '',
              mapelLabel: prefixHuruf + mpMulok.nama,
              stat: statMulok
            });
            if (statMulok.jumlahSiswa > 0) activeStats.push(statMulok);
          } else {
            displayRows.push({
              rowType: 'MULOK_PLACEHOLDER',
              noLabel: '',
              mapelLabel: prefixHuruf + '-',
              stat: null
            });
          }
        }
      }

      // 3. Baris RATA-RATA Bawah
      const nAktif = activeStats.length;
      const sumBins = [0, 0, 0, 0, 0, 0, 0, 0, 0, 0];
      let sumSiswa = 0;
      let sumRata = 0;

      activeStats.forEach(st => {
        sumSiswa += st.jumlahSiswa;
        sumRata += st.rataRata;
        for (let b = 0; b < 10; b++) {
          sumBins[b] += st.bins[b];
        }
      });

      const avgSiswaStr = nAktif > 0 ? formatRataIntervalTarafSerap(sumSiswa / nAktif) : '0';
      const avgBinsStr = sumBins.map(totalBin =>
        nAktif > 0 ? formatRataIntervalTarafSerap(totalBin / nAktif) : '0'
      );
      const overallAvg = nAktif > 0 ? (sumRata / nAktif) : null;

      const rataRataRow = {
        jumlahSiswaStr: avgSiswaStr,
        trgtPersen: '100%',
        pTgPersen: '100%',
        binsStr: avgBinsStr,
        rataRataStr: overallAvg !== null ? formatDesimalId2(overallAvg) : '-',
        ptsStr: overallAvg !== null ? (formatDesimalId2(overallAvg) + '%') : '-',
        ket: ''
      };

      return {
        displayRows: displayRows,
        rataRataRow: rataRataRow,
        activeCount: nAktif
      };
    }

    function buildHtmlDokumenTarafSerap(forExcel) {
      initDefaultTarafSerapConfig();
      const cfg = (proctorState.data && proctorState.data.config) || {};
      const namaSekolah = String(cfg.Nama_Sekolah || schoolBranding.namaSekolah || 'SD 3 Jojo').trim();
      const dataTabel = susunDataTabelTarafSerap();

      const judulUpper = String(tarafSerapUiState.jenisAsesmen || 'SUMATIF TENGAH SEMESTER (STS) GANJIL').toUpperCase();
      const semesterUpper = String(tarafSerapUiState.semester || 'SEMESTER GASAL').toUpperCase();
      const tahunAjaranUpper = String(tarafSerapUiState.tahunAjaran || '2026/2027')
        .replace(/^tahun\s*ajaran\s*/i, '')
        .trim()
        .toUpperCase();

      const intervalHeaders = ['0-10', '11-20', '21-30', '31-40', '41-50', '51-60', '61-70', '71-80', '81-90', '91-100'];

      const bodyRowsHtml = dataTabel.displayRows.map(row => {
        const isHeaderMulok = row.rowType === 'MULOK_HEADER';
        const isSubMulok = row.rowType === 'MULOK_ITEM' || row.rowType === 'MULOK_PLACEHOLDER';
        const tdMapelClass = isSubMulok ? 'ts-col-submapel' : 'ts-col-mapel';
        const tdMapelStyle = forExcel
          ? (isSubMulok ? 'text-align:left; padding-left:18px;' : 'text-align:left; padding-left:6px;')
          : '';
        const labelHtml = isHeaderMulok
          ? `<strong>${escapeHtml(row.mapelLabel)}</strong>`
          : escapeHtml(row.mapelLabel);

        if (!row.stat) {
          const emptyTds = new Array(16).fill('<td></td>').join('');
          return `
            <tr>
              <td>${escapeHtml(row.noLabel)}</td>
              <td class="${tdMapelClass}" style="${tdMapelStyle}">${labelHtml}</td>
              ${emptyTds}
            </tr>`;
        }

        const st = row.stat;
        const binTds = st.bins.map(cnt => `<td>${cnt}</td>`).join('');
        const numStyle = forExcel ? ' style="mso-number-format:\'0.00\';"' : '';
        const txtStyle = forExcel ? ' style="mso-number-format:\'\\@\';"' : '';

        return `
          <tr>
            <td>${escapeHtml(row.noLabel)}</td>
            <td class="${tdMapelClass}" style="${tdMapelStyle}">${labelHtml}</td>
            <td>${st.jumlahSiswa}</td>
            <td${txtStyle}>${st.trgtPersen}</td>
            <td${txtStyle}>${st.pTgPersen}</td>
            ${binTds}
            <td${numStyle}>${st.rataRataStr}</td>
            <td${txtStyle}>${st.ptsStr}</td>
            <td>${escapeHtml(st.ket)}</td>
          </tr>`;
      }).join('');

      const rr = dataTabel.rataRataRow;
      const rrBinTds = rr.binsStr.map(v => `<td>${v}</td>`).join('');
      const rrNumStyle = forExcel ? ' style="mso-number-format:\'0.00\'; font-weight:bold;"' : '';
      const rrTxtStyle = forExcel ? ' style="mso-number-format:\'\\@\'; font-weight:bold;"' : '';

      const rataRataHtml = `
        <tr class="ts-row-rata">
          <td colspan="2" style="text-align:center; font-weight:700;">RATA-RATA</td>
          <td>${rr.jumlahSiswaStr}</td>
          <td${rrTxtStyle}>${rr.trgtPersen}</td>
          <td${rrTxtStyle}>${rr.pTgPersen}</td>
          ${rrBinTds}
          <td${rrNumStyle}>${rr.rataRataStr}</td>
          <td${rrTxtStyle}>${rr.ptsStr}</td>
          <td></td>
        </tr>`;

      const intervalThHtml = intervalHeaders.map(lbl => {
        const xlTextAttr = forExcel ? ' style="width:38px; mso-number-format:\'\\@\';"' : ' style="width:38px;"';
        return `<th${xlTextAttr}>${lbl}</th>`;
      }).join('');

      const kopHtml = forExcel
        ? `
          <table style="width:100%; border-collapse:collapse; margin-bottom:10px;">
            <tr><td colspan="18" style="text-align:center; font-weight:bold; font-size:12pt; border:none;">PENCAPAIAN DAN DAYA SERAP</td></tr>
            <tr><td colspan="18" style="text-align:center; font-weight:bold; font-size:12pt; border:none;">${escapeHtml(judulUpper)}</td></tr>
            <tr><td colspan="18" style="text-align:center; font-weight:bold; font-size:12pt; border:none;">${escapeHtml(semesterUpper)}</td></tr>
            <tr><td colspan="18" style="text-align:center; font-weight:bold; font-size:12pt; border:none;">TAHUN AJARAN ${escapeHtml(tahunAjaranUpper)}</td></tr>
            <tr><td colspan="18" style="border:none; height:8px;"></td></tr>
          </table>`
        : `
          <div class="ts-kop-judul">
            <div>PENCAPAIAN DAN DAYA SERAP</div>
            <div id="tsViewJudul">${escapeHtml(judulUpper)}</div>
            <div id="tsViewSemester">${escapeHtml(semesterUpper)}</div>
            <div id="tsViewTahunAjaran">TAHUN AJARAN ${escapeHtml(tahunAjaranUpper)}</div>
          </div>`;

      const ttdHtml = forExcel
        ? `
          <table style="width:100%; border-collapse:collapse; margin-top:16px; font-size:10.5pt;">
            <tr><td colspan="18" style="border:none; height:10px;"></td></tr>
            <tr>
              <td colspan="2" style="border:none;"></td>
              <td colspan="6" style="border:none; text-align:left;">Mengetahui,</td>
              <td colspan="3" style="border:none;"></td>
              <td colspan="7" style="border:none; text-align:left;" id="tsViewKotaTanggal">${escapeHtml(tarafSerapUiState.kotaTanggal)}</td>
            </tr>
            <tr>
              <td colspan="2" style="border:none;"></td>
              <td colspan="6" style="border:none; text-align:left;">Kepala ${escapeHtml(namaSekolah)}</td>
              <td colspan="3" style="border:none;"></td>
              <td colspan="7" style="border:none; text-align:left;" id="tsViewJabatanGuru">${escapeHtml(tarafSerapUiState.jabatanGuru)}</td>
            </tr>
            <tr><td colspan="18" style="border:none; height:48px;"></td></tr>
            <tr>
              <td colspan="2" style="border:none;"></td>
              <td colspan="6" style="border:none; text-align:left; font-weight:bold; text-decoration:underline;">${escapeHtml(tarafSerapUiState.namaKepsek)}</td>
              <td colspan="3" style="border:none;"></td>
              <td colspan="7" style="border:none; text-align:left; font-weight:bold; text-decoration:underline;">${escapeHtml(tarafSerapUiState.namaGuru)}</td>
            </tr>
            <tr>
              <td colspan="2" style="border:none;"></td>
              <td colspan="6" style="border:none; text-align:left;">${escapeHtml(tarafSerapUiState.nipKepsek)}</td>
              <td colspan="3" style="border:none;"></td>
              <td colspan="7" style="border:none; text-align:left;">${escapeHtml(tarafSerapUiState.nipGuru)}</td>
            </tr>
          </table>`
        : `
          <table class="ts-ttd-table">
            <tr>
              <td style="width:8%;"></td>
              <td style="width:42%; text-align:left;">
                <div>Mengetahui,</div>
                <div>Kepala ${escapeHtml(namaSekolah)}</div>
                <div class="ts-ttd-space"></div>
                <div class="ts-ttd-nama" id="tsViewNamaKepsek">${escapeHtml(tarafSerapUiState.namaKepsek)}</div>
                <div id="tsViewNipKepsek">${escapeHtml(tarafSerapUiState.nipKepsek)}</div>
              </td>
              <td style="width:10%;"></td>
              <td style="width:40%; text-align:left;">
                <div id="tsViewKotaTanggal">${escapeHtml(tarafSerapUiState.kotaTanggal)}</div>
                <div id="tsViewJabatanGuru">${escapeHtml(tarafSerapUiState.jabatanGuru)}</div>
                <div class="ts-ttd-space"></div>
                <div class="ts-ttd-nama" id="tsViewNamaGuru">${escapeHtml(tarafSerapUiState.namaGuru)}</div>
                <div id="tsViewNipGuru">${escapeHtml(tarafSerapUiState.nipGuru)}</div>
              </td>
            </tr>
          </table>`;

      return `
        <div class="taraf-serap-sheet">
          ${kopHtml}
          <table class="ts-table" border="${forExcel ? '1' : '0'}">
            <thead>
              <tr>
                <th rowspan="2" style="width:32px;">No.</th>
                <th rowspan="2" style="width:195px;">Muatan Pelajaran</th>
                <th rowspan="2" style="width:52px;">Jumlah<br>Siswa</th>
                <th rowspan="2" style="width:46px;">Trgt<br>%</th>
                <th rowspan="2" style="width:46px;">P Tg<br>%</th>
                <th colspan="10">Jumlah siswa yang memperoleh nilai</th>
                <th rowspan="2" style="width:66px;">Rata-rata<br>Nilai</th>
                <th rowspan="2" style="width:66px;">PTS<br>%</th>
                <th rowspan="2" style="width:62px;">Ket.</th>
              </tr>
              <tr>
                ${intervalThHtml}
              </tr>
            </thead>
            <tbody>
              ${bodyRowsHtml}
              ${rataRataHtml}
            </tbody>
          </table>
          ${ttdHtml}
        </div>`;
    }

    function onTarafSerapSettingChange() {
      const getVal = id => {
        const el = document.getElementById(id);
        return el ? el.value : '';
      };

      tarafSerapUiState.jenisAsesmen = getVal('tsInputJudul');
      tarafSerapUiState.semester = getVal('tsInputSemester');
      tarafSerapUiState.tahunAjaran = getVal('tsInputTahunAjaran');
      tarafSerapUiState.kotaTanggal = getVal('tsInputKotaTanggal');
      tarafSerapUiState.namaKepsek = getVal('tsInputNamaKepsek');
      tarafSerapUiState.nipKepsek = getVal('tsInputNipKepsek');
      tarafSerapUiState.jabatanGuru = getVal('tsInputJabatanGuru');
      tarafSerapUiState.namaGuru = getVal('tsInputNamaGuru');
      tarafSerapUiState.nipGuru = getVal('tsInputNipGuru');

      const setTxt = (id, text) => {
        const el = document.getElementById(id);
        if (el) el.textContent = text;
      };

      const taClean = String(tarafSerapUiState.tahunAjaran || '')
        .replace(/^tahun\s*ajaran\s*/i, '')
        .trim()
        .toUpperCase();

      setTxt('tsViewJudul', String(tarafSerapUiState.jenisAsesmen || '').toUpperCase());
      setTxt('tsViewSemester', String(tarafSerapUiState.semester || '').toUpperCase());
      setTxt('tsViewTahunAjaran', 'TAHUN AJARAN ' + taClean);
      setTxt('tsViewKotaTanggal', tarafSerapUiState.kotaTanggal);
      setTxt('tsViewNamaKepsek', tarafSerapUiState.namaKepsek);
      setTxt('tsViewNipKepsek', tarafSerapUiState.nipKepsek);
      setTxt('tsViewJabatanGuru', tarafSerapUiState.jabatanGuru);
      setTxt('tsViewNamaGuru', tarafSerapUiState.namaGuru);
      setTxt('tsViewNipGuru', tarafSerapUiState.nipGuru);
    }

    function renderTabTarafSerap() {
      const container = document.getElementById('proctorContentContainer');
      if (!container) return;

      // Pastikan data Nilai Olahan / Jadi sudah dimuat dari server
      if (!rekapUiState.loaded && !rekapUiState.loading) {
        muatDataRekapNilaiOlahan(false);
        return;
      }

      if (rekapUiState.loading && !rekapUiState.loaded) {
        container.innerHTML = `
          <div class="card" style="text-align:center; padding:42px 24px;">
            <div class="refresh-spinner-ring"></div>
            <div style="font-weight:800; color:var(--primary-dark); font-size:1rem;">Memuat Data Nilai Olahan untuk Laporan Taraf Serap...</div>
            <div style="font-size:0.84rem; color:var(--muted); margin-top:4px;">Mengambil rekap nilai akhir lintas mata pelajaran secara otomatis.</div>
          </div>`;
        return;
      }

      initDefaultTarafSerapConfig();
      const dokumenHtml = buildHtmlDokumenTarafSerap(false);

      container.innerHTML = `
        <div class="card">
          <div class="taraf-serap-control-card no-print">
            <div style="display:flex; flex-wrap:wrap; align-items:center; justify-content:space-between; gap:10px; padding-bottom:10px; border-bottom:1px dashed #cbd5e1;">
              <div>
                <h3 style="margin:0 0 2px; color:var(--primary-dark); font-size:1.05rem;">📊 Laporan Pencapaian &amp; Daya Serap (Taraf Serap)</h3>
                <div style="font-size:0.8rem; color:var(--muted);">
                  Dihitung otomatis dari <strong>Nilai Olahan / Jadi</strong> modul Rekapitulasi Nilai (KKTP: <strong>${rekapUiState.kktp}</strong>).
                </div>
              </div>
              <div style="display:flex; flex-wrap:wrap; align-items:center; gap:8px;">
                <button type="button" class="btn btn-outline btn-sm"
                  ${rekapUiState.loading ? 'disabled' : ''} onclick="muatDataRekapNilaiOlahan(true)">
                  ${rekapUiState.loading ? '⏳ Memuat...' : '🔄 Segarkan Nilai Olahan'}
                </button>
                <button type="button" class="btn btn-success btn-sm" onclick="unduhExcelTarafSerap()">
                  📥 Unduh Excel Taraf Serap
                </button>
                <button type="button" class="btn btn-primary btn-sm" onclick="cetakTarafSerap()">
                  🖨 Cetak Taraf Serap (PDF / Print)
                </button>
              </div>
            </div>

            <div class="taraf-serap-form-grid">
              <div class="form-group">
                <label for="tsInputJudul">Jenis Asesmen / Judul</label>
                <input type="text" id="tsInputJudul" class="form-control"
                  value="${escapeHtml(tarafSerapUiState.jenisAsesmen)}"
                  oninput="onTarafSerapSettingChange()" />
              </div>
              <div class="form-group">
                <label for="tsInputSemester">Semester</label>
                <select id="tsInputSemester" class="form-control" onchange="onTarafSerapSettingChange()">
                  <option value="SEMESTER GASAL" ${tarafSerapUiState.semester === 'SEMESTER GASAL' ? 'selected' : ''}>SEMESTER GASAL</option>
                  <option value="SEMESTER GENAP" ${tarafSerapUiState.semester === 'SEMESTER GENAP' ? 'selected' : ''}>SEMESTER GENAP</option>
                </select>
              </div>
              <div class="form-group">
                <label for="tsInputTahunAjaran">Tahun Ajaran</label>
                <input type="text" id="tsInputTahunAjaran" class="form-control"
                  value="${escapeHtml(tarafSerapUiState.tahunAjaran)}"
                  oninput="onTarafSerapSettingChange()" />
              </div>
              <div class="form-group">
                <label for="tsInputKotaTanggal">Kota &amp; Tanggal Cetak</label>
                <input type="text" id="tsInputKotaTanggal" class="form-control"
                  value="${escapeHtml(tarafSerapUiState.kotaTanggal)}"
                  oninput="onTarafSerapSettingChange()" />
              </div>
              <div class="form-group">
                <label for="tsInputNamaKepsek">Nama Kepala Sekolah</label>
                <input type="text" id="tsInputNamaKepsek" class="form-control"
                  value="${escapeHtml(tarafSerapUiState.namaKepsek)}"
                  oninput="onTarafSerapSettingChange()" />
              </div>
              <div class="form-group">
                <label for="tsInputNipKepsek">NIP Kepala Sekolah</label>
                <input type="text" id="tsInputNipKepsek" class="form-control"
                  value="${escapeHtml(tarafSerapUiState.nipKepsek)}"
                  oninput="onTarafSerapSettingChange()" />
              </div>
              <div class="form-group">
                <label for="tsInputJabatanGuru">Jabatan Guru Kelas</label>
                <input type="text" id="tsInputJabatanGuru" class="form-control"
                  value="${escapeHtml(tarafSerapUiState.jabatanGuru)}"
                  oninput="onTarafSerapSettingChange()" />
              </div>
              <div class="form-group">
                <label for="tsInputNamaGuru">Nama Guru Kelas</label>
                <input type="text" id="tsInputNamaGuru" class="form-control"
                  value="${escapeHtml(tarafSerapUiState.namaGuru)}"
                  oninput="onTarafSerapSettingChange()" />
              </div>
              <div class="form-group">
                <label for="tsInputNipGuru">NIP Guru Kelas</label>
                <input type="text" id="tsInputNipGuru" class="form-control"
                  value="${escapeHtml(tarafSerapUiState.nipGuru)}"
                  oninput="onTarafSerapSettingChange()" />
              </div>
            </div>
          </div>

          <div class="taraf-serap-sheet-wrap" id="tarafSerapPreviewWrap">
            ${dokumenHtml}
          </div>
        </div>`;
    }

    function cetakTarafSerap() {
      onTarafSerapSettingChange();
      const printBox = document.getElementById('printOnlyContainer');
      if (!printBox) return;

      // Suntikkan aturan kertas A4 Landscape khusus cetak Taraf Serap agar 18 kolom muat 1 lembar
      let pageStyleEl = document.getElementById('dynamicTarafSerapPageStyle');
      if (!pageStyleEl) {
        pageStyleEl = document.createElement('style');
        pageStyleEl.id = 'dynamicTarafSerapPageStyle';
        document.head.appendChild(pageStyleEl);
      }
      pageStyleEl.textContent = '@media print { @page { size: A4 landscape; margin: 8mm 9mm; } }';

      document.body.classList.add('printing-taraf-serap');
      printBox.innerHTML = buildHtmlDokumenTarafSerap(false);

      const cleanupAfterPrint = () => {
        document.body.classList.remove('printing-taraf-serap');
        printBox.innerHTML = '';
        if (pageStyleEl && pageStyleEl.parentNode) {
          pageStyleEl.parentNode.removeChild(pageStyleEl);
        }
        window.removeEventListener('afterprint', cleanupAfterPrint);
      };

      window.addEventListener('afterprint', cleanupAfterPrint);
      setTimeout(() => {
        window.print();
        setTimeout(cleanupAfterPrint, 1200);
      }, 120);
    }

    function unduhExcelTarafSerap() {
      onTarafSerapSettingChange();
      const bodyTableHtml = buildHtmlDokumenTarafSerap(true);

      const excelDocHtml = `
        <html xmlns:o="urn:schemas-microsoft-com:office:office"
              xmlns:x="urn:schemas-microsoft-com:office:excel"
              xmlns="http://www.w3.org/TR/REC-html40">
        <head>
          <meta charset="UTF-8" />
          <!--[if gte mso 9]>
          <xml>
            <x:ExcelWorkbook>
              <x:ExcelWorksheets>
                <x:ExcelWorksheet>
                  <x:Name>Taraf Serap</x:Name>
                  <x:WorksheetOptions>
                    <x:Print>
                      <x:ValidPrinterInfo/>
                      <x:PaperSizeIndex>9</x:PaperSizeIndex>
                      <x:HorizontalResolution>600</x:HorizontalResolution>
                      <x:VerticalResolution>600</x:VerticalResolution>
                    </x:Print>
                    <x:PageSetup>
                      <x:Layout x:Orientation="Landscape"/>
                    </x:PageSetup>
                  </x:WorksheetOptions>
                </x:ExcelWorksheet>
              </x:ExcelWorksheets>
            </x:ExcelWorkbook>
          </xml>
          <![endif]-->
          <style>
            body { font-family: Arial, sans-serif; color: #000000; }
            .ts-table { border-collapse: collapse; width: 100%; font-size: 10pt; }
            .ts-table th, .ts-table td { border: 1px solid #000000; padding: 4px 5px; text-align: center; vertical-align: middle; }
            .ts-table thead th { background-color: #e2e8f0; font-weight: bold; }
            .ts-row-rata td { background-color: #f1f5f9; font-weight: bold; }
          </style>
        </head>
        <body>
          ${bodyTableHtml}
        </body>
        </html>`;

      const blob = new Blob(['\ufeff', excelDocHtml], {
        type: 'application/vnd.ms-excel;charset=utf-8'
      });

      const safePart = str => String(str || '')
        .trim()
        .replace(/[^a-zA-Z0-9_-]+/g, '_')
        .replace(/^_+|_+$/g, '');

      const fileName = [
        'Taraf_Serap',
        safePart(tarafSerapUiState.jenisAsesmen || 'Asesmen'),
        safePart(tarafSerapUiState.semester || 'Semester'),
        safePart(tarafSerapUiState.tahunAjaran || '2026_2027')
      ].filter(Boolean).join('_') + '.xls';

      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = fileName;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      setTimeout(() => URL.revokeObjectURL(url), 1000);
    }

    function renderTabTarafSerapPlaceholder() {
      renderTabTarafSerap();
    }

    function renderProctorActiveTab() {
      if (!proctorState.data) return;
      const tab = proctorState.activeTab;
      if (tab === 'monitor') renderTabMonitor();
      else if (tab === 'jadwal') renderTabJadwal();
      else if (tab === 'soal') renderTabSoal();
      else if (tab === 'ljm') renderTabLjm();
      else if (tab === 'koreksi') renderTabKoreksi();
      else if (tab === 'analisis') renderTabAnalisis();
      else if (tab === 'tindaklanjut') renderTabTindakLanjut();
      else if (tab === 'peserta') renderTabPeserta();
      else if (tab === 'rekapnilai') renderTabRekapNilai();
      else if (tab === 'tarafserap') renderTabTarafSerapPlaceholder();
      else if (tab === 'pengaturan') renderTabPengaturan();
    }

    const renderProctorDashboard = renderProctorActiveTab;

    // =========================================================
    // FLOATING CALLOUT GRID NOMOR SOAL (ANTI-CLIPPING & AUTO-REFRESH SAFE)
    // =========================================================
    let proctorCalloutHideTimer = null;

    function pastikanElemenProctorGridCallout() {
      let el = document.getElementById('proctorGridCalloutPopover');
      if (!el) {
        el = document.createElement('div');
        el.id = 'proctorGridCalloutPopover';
        el.className = 'proctor-grid-callout';
        el.addEventListener('mouseenter', () => {
          clearTimeout(proctorCalloutHideTimer);
        });
        el.addEventListener('mouseleave', () => {
          if (proctorState.gridCallout && !proctorState.gridCallout.pinned) {
            jadwalkanTutupProctorGridCallout();
          }
        });
        el.addEventListener('click', (e) => {
          e.stopPropagation();
        });
        document.body.appendChild(el);
      }
      return el;
    }

    document.addEventListener('click', () => {
      if (proctorState.gridCallout) {
        tutupProctorGridCallout(true);
      }
    });

    function getProgresSoalMuridUntukMonitor(noAbsen, mapel) {
      const d = proctorState.data;
      if (!d) return { totalSoal: 0, sudahCount: 0, raguCount: 0, belumCount: 0, hasDraftAktif: false, detailNomor: [] };

      const targetMapel = String(mapel || '').trim();
      const targetAbsen = String(noAbsen || '').trim();

      // Hanya baca baris yang sedang berlangsung (DRAFT_AKTIF) pada sesi aktif saat ini
      const draftMatches = (d.hasilList || []).filter(h =>
        String(h.mapel || '').trim() === targetMapel &&
        String(h.noAbsen || '').trim() === targetAbsen &&
        String(h.status || '').trim().toUpperCase() === 'DRAFT_AKTIF'
      );
      const rec = draftMatches.length > 0 ? draftMatches[draftMatches.length - 1] : null;

      if (rec && rec.progresSoal && Array.isArray(rec.progresSoal.detailNomor)) {
        return Object.assign({}, rec.progresSoal, { hasDraftAktif: true });
      }

      // Jika belum ada DRAFT_AKTIF (status Stand-by), seluruh nomor tampil abu-abu (Belum: N, Sudah: 0)
      const soalMapel = (d.soalList || []).filter(s => String(s.mapel || '').trim() === targetMapel).sort((a, b) => a.no - b.no);
      const detailNomor = soalMapel.map(s => ({ no: s.no, status: 'belum' }));
      return {
        totalSoal: detailNomor.length,
        sudahCount: 0,
        raguCount: 0,
        belumCount: detailNomor.length,
        hasDraftAktif: false,
        sudahList: [],
        raguList: [],
        belumList: detailNomor.map(x => x.no),
        detailNomor: detailNomor
      };
    }

    function isiDanPosisikanProctorGridCallout(noAbsen, mapel, anchorEl) {
      const d = proctorState.data;
      if (!d) return;
      const murid = (d.muridList || []).find(m => String(m.noAbsen) === String(noAbsen));
      if (!murid) return;

      const prog = getProgresSoalMuridUntukMonitor(noAbsen, mapel);
      const pop = pastikanElemenProctorGridCallout();
      const isPinned = Boolean(proctorState.gridCallout && proctorState.gridCallout.pinned);
      const statusSesiLabel = prog.hasDraftAktif ? 'Sedang Mengerjakan' : 'Stand-by (Belum Mulai)';

      const gridBoxesHtml = prog.detailNomor.length > 0
        ? prog.detailNomor.map(item => {
            const cls = (prog.hasDraftAktif && item.status === 'sudah')
              ? 'num-sudah'
              : ((prog.hasDraftAktif && item.status === 'ragu') ? 'num-ragu' : 'num-belum');
            const titleText = (prog.hasDraftAktif && item.status === 'sudah')
              ? 'Sudah Dijawab'
              : ((prog.hasDraftAktif && item.status === 'ragu') ? 'Ragu-Ragu' : 'Belum Dikerjakan');
            return `<div class="callout-num-box ${cls}" title="Soal No. ${item.no}: ${titleText}">${item.no}</div>`;
          }).join('')
        : '<div style="grid-column:1/-1; text-align:center; font-size:0.78rem; color:var(--muted); padding:8px 0;">Belum ada butir soal aktif pada mapel ini.</div>';

      pop.innerHTML = `
        <div style="display:flex; align-items:flex-start; justify-content:space-between; gap:8px;">
          <div style="min-width:0;">
            <div style="font-size:0.84rem; font-weight:800; color:var(--primary-dark); white-space:nowrap; overflow:hidden; text-overflow:ellipsis;">
              ${escapeHtml(murid.noAbsen)}. ${escapeHtml(murid.nama)}
            </div>
            <div style="font-size:0.72rem; color:var(--muted); font-weight:600;">
              ${escapeHtml(mapel)} • Total ${prog.totalSoal} Soal • ${statusSesiLabel} ${isPinned ? '• 📌 Tersemat' : ''}
            </div>
          </div>
          <button type="button" class="btn btn-outline btn-sm" style="padding:2px 7px; font-size:0.74rem; line-height:1.2;" onclick="tutupProctorGridCallout(true)" title="Tutup">✕</button>
        </div>

        <div class="callout-num-grid">${gridBoxesHtml}</div>

        <div class="callout-legend">
          <span><i class="callout-dot" style="background:#16a34a;"></i>Sudah (${prog.hasDraftAktif ? prog.sudahCount : 0})</span>
          <span><i class="callout-dot" style="background:#f59e0b;"></i>Ragu (${prog.hasDraftAktif ? prog.raguCount : 0})</span>
          <span><i class="callout-dot" style="background:#cbd5e1;"></i>Belum (${prog.hasDraftAktif ? prog.belumCount : prog.totalSoal})</span>
        </div>
      `;

      pop.classList.add('open');

      // Hitung koordinat cerdas agar tidak terpotong tepi layar
      const targetBtn = anchorEl || document.querySelector(`[data-grid-trigger="${CSS.escape(String(noAbsen))}"]`);
      if (targetBtn) {
        const rect = targetBtn.getBoundingClientRect();
        const popRect = pop.getBoundingClientRect();
        const vw = window.innerWidth;
        const vh = window.innerHeight;

        let left = rect.left;
        if (left + popRect.width > vw - 12) {
          left = Math.max(12, rect.right - popRect.width);
        }
        if (left < 12) left = 12;

        let top = rect.bottom + 6;
        if (top + popRect.height > vh - 12) {
          top = Math.max(12, rect.top - popRect.height - 6);
        }

        pop.style.left = Math.round(left) + 'px';
        pop.style.top = Math.round(top) + 'px';
      }

      document.querySelectorAll('.btn-intip-grid').forEach(b => {
        b.classList.toggle('is-active', b.getAttribute('data-grid-trigger') === String(noAbsen));
      });
    }

    function hoverProctorGridCallout(event, noAbsen, mapel) {
      clearTimeout(proctorCalloutHideTimer);
      if (proctorState.gridCallout && proctorState.gridCallout.pinned && proctorState.gridCallout.noAbsen !== String(noAbsen)) {
        return; // Jangan ganggu callout lain yang sedang dikunci klik oleh proktor
      }
      proctorState.gridCallout = {
        noAbsen: String(noAbsen),
        mapel: String(mapel),
        pinned: Boolean(proctorState.gridCallout && proctorState.gridCallout.pinned && proctorState.gridCallout.noAbsen === String(noAbsen))
      };
      isiDanPosisikanProctorGridCallout(noAbsen, mapel, event.currentTarget);
    }

    function jadwalkanTutupProctorGridCallout() {
      clearTimeout(proctorCalloutHideTimer);
      proctorCalloutHideTimer = setTimeout(() => {
        if (proctorState.gridCallout && !proctorState.gridCallout.pinned) {
          tutupProctorGridCallout(true);
        }
      }, 200);
    }

    function togglePinProctorGridCallout(event, noAbsen, mapel) {
      event.stopPropagation();
      clearTimeout(proctorCalloutHideTimer);
      const isSamePinned = Boolean(
        proctorState.gridCallout &&
        proctorState.gridCallout.pinned &&
        proctorState.gridCallout.noAbsen === String(noAbsen)
      );
      if (isSamePinned) {
        tutupProctorGridCallout(true);
        return;
      }
      proctorState.gridCallout = {
        noAbsen: String(noAbsen),
        mapel: String(mapel),
        pinned: true
      };
      isiDanPosisikanProctorGridCallout(noAbsen, mapel, event.currentTarget);
    }

    function tutupProctorGridCallout(forceClose) {
      if (!forceClose && proctorState.gridCallout && proctorState.gridCallout.pinned) return;
      proctorState.gridCallout = null;
      const pop = document.getElementById('proctorGridCalloutPopover');
      if (pop) pop.classList.remove('open');
      document.querySelectorAll('.btn-intip-grid').forEach(b => b.classList.remove('is-active'));
    }

    // =========================================================
    // HELPER SESI ASESMEN & FILTER WAKTU HIBRIDA PROKTOR
    // =========================================================
    function isSesiPerbaikanItem(item) {
      if (!item) return false;
      const kode = Number(item.sesiKode || 0);
      const label = String(item.sesiUjian || '').trim().toLowerCase();
      return kode > 0 || label.startsWith('perbaikan');
    }

    function buildBadgeSesiUjianProktor(item) {
      const isPerbaikan = isSesiPerbaikanItem(item);
      const label = String((item && item.sesiUjian) || (isPerbaikan ? 'Perbaikan 1' : 'Ujian Utama')).trim();
      if (isPerbaikan) {
        return `<span data-sesi-badge="1" data-sesi-badge-injected="1" class="badge" style="display:inline-flex; align-items:center; gap:3px; background:#fef3c7; color:#92400e; border:1px solid #f59e0b; font-size:0.7rem; padding:2px 7px; font-weight:800; white-space:nowrap;">${escapeHtml(label)}</span>`;
      }
      return `<span data-sesi-badge="1" data-sesi-badge-injected="1" class="badge" style="display:inline-flex; align-items:center; gap:3px; background:#dbeafe; color:#1e40af; border:1px solid #93c5fd; font-size:0.7rem; padding:2px 7px; font-weight:800; white-space:nowrap;">${escapeHtml(label)}</span>`;
    }

    function filterHasilBySesiProktor(list) {
      const mode = String(proctorState.sessionFilterMode || 'ALL').trim().toUpperCase();
      const arr = Array.isArray(list) ? list.slice() : [];

      if (mode === 'UTAMA') {
        return arr.filter(h => !isSesiPerbaikanItem(h));
      }

      if (mode === 'TERBAIK_PER_MURID') {
        const bestByAbsen = {};
        arr.forEach(h => {
          const key = String(h.noAbsen || '').trim();
          if (!key) return;
          const cur = bestByAbsen[key];
          if (!cur) {
            bestByAbsen[key] = h;
            return;
          }
          const scoreH = Number(h.nilaiAkhir || 0);
          const scoreCur = Number(cur.nilaiAkhir || 0);
          if (scoreH > scoreCur) {
            bestByAbsen[key] = h;
          } else if (scoreH === scoreCur) {
            const kodeH = Number(h.sesiKode || 0);
            const kodeCur = Number(cur.sesiKode || 0);
            if (kodeH > kodeCur || (kodeH === kodeCur && Number(h.rowIndex || 0) > Number(cur.rowIndex || 0))) {
              bestByAbsen[key] = h;
            }
          }
        });
        return Object.keys(bestByAbsen)
          .map(k => bestByAbsen[k])
          .sort((a, b) => Number(a.noAbsen) - Number(b.noAbsen));
      }

      return arr.sort((a, b) => {
        const diffAbsen = Number(a.noAbsen) - Number(b.noAbsen);
        if (!isNaN(diffAbsen) && diffAbsen !== 0) return diffAbsen;
        return Number(a.sesiKode || 0) - Number(b.sesiKode || 0);
      });
    }

    function buildSelectFilterSesiProktor(onChangeFnCall) {
      const mode = String(proctorState.sessionFilterMode || 'ALL').trim().toUpperCase();
      return `
        <select class="form-control" style="width:auto; min-width:215px; padding:6px 10px; font-size:0.82rem; font-weight:700;"
          title="Filter Sesi Asesmen"
          onchange="proctorState.sessionFilterMode=this.value; ${onChangeFnCall}">
          <option value="ALL" ${mode === 'ALL' ? 'selected' : ''}>Filter Sesi: Semua Sesi</option>
          <option value="UTAMA" ${mode === 'UTAMA' ? 'selected' : ''}>Filter Sesi: Ujian Utama Saja</option>
          <option value="TERBAIK_PER_MURID" ${mode === 'TERBAIK_PER_MURID' ? 'selected' : ''}>Filter Sesi: Hasil Terbaru / Tertinggi per Murid</option>
        </select>`;
    }

    function parseWibDateTimeMs(ymdStr, hmStr) {
      const ymd = String(ymdStr || '').trim();
      const rawHm = String(hmStr || '').trim();
      if (!ymd || !rawHm) return NaN;
      const parts = rawHm.split(':');
      if (parts.length < 2) return NaN;
      const hh = String(parts[0] || '00').padStart(2, '0');
      const mm = String(parts[1] || '00').padStart(2, '0');
      return new Date(`${ymd}T${hh}:${mm}:00+07:00`).getTime();
    }

    function isHasilAktifDalamKonteksWaktu(h, d, estNowMs) {
      if (!h) return false;
      const statusStr = String(h.status || '').trim().toUpperCase();
      const tsMs = Number(h.timestampMs || 0);
      const todayYMD = String(d.todayYMD || '').trim();
      const isPerbaikan = isSesiPerbaikanItem(h);
      const mapelLower = String(h.mapel || '').trim().toLowerCase();

      // Cek apakah Ujian Utama memiliki slot jadwal aktif di Jadwal_Tes hari ini
      const jadwalCocok = !isPerbaikan
        ? (d.jadwalList || []).filter(j => {
            const jStatus = String(j.status || 'AKTIF').trim().toUpperCase();
            const jMapel = String(j.mapel || '').trim().toLowerCase();
            const jTgl = String(j.tanggalYMD || j.tanggal || '').trim();
            const isHariIni = j.isToday === true || (todayYMD && jTgl === todayYMD);
            const hasSlotJam = String(j.jamMulai || '').trim() !== '' || String(j.jamSelesai || '').trim() !== '';
            return jStatus === 'AKTIF' && jMapel === mapelLower && isHariIni && hasSlotJam;
          })
        : [];

      // ATURAN A: Ujian Utama terjadwal di Jadwal_Tes -> jamMulai s.d. jamSelesai + 15 menit toleransi
      if (!isPerbaikan && jadwalCocok.length > 0) {
        const startOfTodayMs = parseWibDateTimeMs(todayYMD, '00:00');
        const endOfTodayMs = parseWibDateTimeMs(todayYMD, '23:59') + 59999;
        const isRecordHariIni = (todayYMD && String(h.tanggalYMD || '').trim() === todayYMD) ||
          (!isNaN(startOfTodayMs) && tsMs >= startOfTodayMs);
        if (!isRecordHariIni) return false;

        return jadwalCocok.some(j => {
          const startMs = String(j.jamMulai || '').trim()
            ? parseWibDateTimeMs(todayYMD, j.jamMulai)
            : startOfTodayMs;
          const endMs = String(j.jamSelesai || '').trim()
            ? parseWibDateTimeMs(todayYMD, j.jamSelesai)
            : endOfTodayMs;
          if (isNaN(startMs) || isNaN(endMs)) return false;
          const batasAkhirToleransiMs = endMs + (15 * 60 * 1000);
          return estNowMs >= startMs && estNowMs <= batasAkhirToleransiMs;
        });
      }

      // ATURAN B: Perbaikan 1-3 / tanpa slot jam -> aktif saat DRAFT_AKTIF + 30 menit pasca waktu kirim
      if (statusStr === 'DRAFT_AKTIF') {
        return true;
      }

      if (tsMs <= 0) return false;
      const selisihMs = estNowMs - tsMs;
      return selisihMs >= -(5 * 60 * 1000) && selisihMs <= (30 * 60 * 1000);
    }

    function toggleKunciResetSelesaiMonitor() {
      if (proctorState.unlockResetSelesai) {
        proctorState.unlockResetSelesai = false;
        renderTabMonitor();
        return;
      }

      bukaDialogCbt({
        type: 'warning',
        title: 'Buka Kunci Reset Sesi Selesai?',
        message: 'Mode darurat ini akan menampilkan tombol Reset pada siswa yang berstatus SELESAI (dalam jendela waktu aktif). Gunakan hanya jika terjadi kesalahan teknis pengiriman. Lanjutkan?',
        cancelText: 'Tetap Kunci',
        confirmText: 'Ya, Buka Kunci Darurat',
        onConfirm: () => {
          proctorState.unlockResetSelesai = true;
          renderTabMonitor();
        }
      });
    }

    // =========================================================
    // TAB 1: KONTROL & PANTAU UJIAN BERLANGSUNG (LINTAS MAPEL)
    // =========================================================
    function renderTabMonitor() {
      const d = proctorState.data;
      const estNowMs = Date.now() + (typeof serverClockOffsetMs === 'number' ? serverClockOffsetMs : 0);
      const unlockResetSelesai = Boolean(proctorState.unlockResetSelesai);

      // Filter semua sesi aktif lintas mapel & lintas agenda berdasarkan Filter Waktu Hibrida
      const aktifHasilList = (d.hasilList || []).filter(h => isHasilAktifDalamKonteksWaktu(h, d, estNowMs));

      const aktifByAbsen = {};
      aktifHasilList.forEach(h => {
        const key = String(h.noAbsen || '').trim();
        if (!aktifByAbsen[key]) aktifByAbsen[key] = [];
        aktifByAbsen[key].push(h);
      });

      Object.keys(aktifByAbsen).forEach(k => {
        aktifByAbsen[k].sort((a, b) => {
          if (a.status === 'DRAFT_AKTIF' && b.status !== 'DRAFT_AKTIF') return -1;
          if (a.status !== 'DRAFT_AKTIF' && b.status === 'DRAFT_AKTIF') return 1;
          return Number(a.sesiKode || 0) - Number(b.sesiKode || 0);
        });
      });

      const muridSorted = (d.muridList || []).slice().sort((a, b) => {
        const na = Number(a.noAbsen);
        const nb = Number(b.noAbsen);
        if (!isNaN(na) && !isNaN(nb)) return na - nb;
        return String(a.noAbsen || '').localeCompare(String(b.noAbsen || ''), 'id');
      });

      let jmlSelesai = 0;
      let jmlMengerjakan = 0;
      let jmlStandBy = 0;

      const rowsHtmlArr = [];
      muridSorted.forEach(m => {
        const keyAbsen = String(m.noAbsen || '').trim();
        const recs = aktifByAbsen[keyAbsen] || [];
        const isAbkMurid = m.isAbk === true || String(m.abk || '').toUpperCase() === 'YA' || String(m.akomodasi || '').toUpperCase().includes('ABK');
        const safeAbsen = escapeJsAttr(m.noAbsen);

        if (recs.length === 0) {
          jmlStandBy++;
          rowsHtmlArr.push(`
            <tr style="opacity:0.84;">
              <td><strong>${escapeHtml(m.noAbsen)}</strong></td>
              <td>${escapeHtml(m.nama)} ${isAbkMurid ? '<span class="badge badge-abk">ABK</span>' : ''}</td>
              <td style="color:var(--muted);">—</td>
              <td><span class="badge" style="background:#f1f5f9; color:#64748b; border:1px solid #cbd5e1;">⏸ Stand-by</span></td>
              <td style="color:var(--muted); font-size:0.8rem;">—</td>
              <td>-</td>
              <td>-</td>
              <td>-</td>
              <td>-</td>
            </tr>`);
          return;
        }

        recs.forEach((rec, idxRec) => {
          const recMapel = String(rec.mapel || '').trim();
          const safeMapel = escapeJsAttr(recMapel);
          const isDraftAktif = String(rec.status || '').trim().toUpperCase() === 'DRAFT_AKTIF';
          const prog = isDraftAktif
            ? getProgresSoalMuridUntukMonitor(m.noAbsen, recMapel)
            : ((rec.progresSoal && typeof rec.progresSoal === 'object')
                ? rec.progresSoal
                : getProgresSoalMuridUntukMonitor(m.noAbsen, recMapel));

          const progresBadgesHtml = isDraftAktif
            ? `<div class="progres-pill-group"
                onmouseenter="hoverProctorGridCallout(event, '${safeAbsen}', '${safeMapel}')"
                onmouseleave="jadwalkanTutupProctorGridCallout()">
                <span class="prog-pill prog-sudah" onclick="togglePinProctorGridCallout(event, '${safeAbsen}', '${safeMapel}')">Sudah: ${prog.sudahCount || 0}</span>
                <span class="prog-pill prog-ragu" onclick="togglePinProctorGridCallout(event, '${safeAbsen}', '${safeMapel}')">Ragu: ${prog.raguCount || 0}</span>
                <span class="prog-pill prog-belum" onclick="togglePinProctorGridCallout(event, '${safeAbsen}', '${safeMapel}')">Belum: ${prog.belumCount || 0}</span>
                <button type="button" class="btn-intip-grid" data-grid-trigger="${escapeHtml(m.noAbsen)}"
                  onclick="togglePinProctorGridCallout(event, '${safeAbsen}', '${safeMapel}')"
                  title="Hover atau klik untuk melihat grid status nomor soal">
                  🔲 Intip Grid
                </button>
              </div>`
            : `<div class="progres-pill-group">
                <span class="prog-pill prog-sudah">Sudah: ${prog.sudahCount || 0}</span>
                <span class="prog-pill prog-belum">Belum: ${prog.belumCount || 0}</span>
              </div>`;

          const mapelSesiHtml = `
            <div style="display:flex; flex-wrap:wrap; align-items:center; gap:5px;">
              <strong style="color:var(--primary-dark); font-size:0.85rem;">${escapeHtml(recMapel)}</strong>
              ${buildBadgeSesiUjianProktor(rec)}
            </div>
            ${rec.agenda ? `<div style="font-size:0.72rem; color:var(--muted); margin-top:2px;">${escapeHtml(rec.agenda)}</div>` : ''}`;

          const durasiStr = (rec.durasiMenit || 0) + ' mnt';
          const tabStr = rec.pindahTab > 0
            ? `<span class="badge badge-offline">${rec.pindahTab}x Pindah</span>`
            : '0';

          let statusBadge = '';
          let nilaiStr = '-';
          let aksiHtml = '-';

          if (rec.status === 'DRAFT_AKTIF') {
            jmlMengerjakan++;
            statusBadge = '<span class="badge badge-abk">⏳ Sedang Mengerjakan</span>';

            const pesanList = Array.isArray(d.pesanPengawasList) ? d.pesanPengawasList : [];
            const riwayatPesan = pesanList.filter(p => {
              const matchUser = (String(p.noAbsen || '').trim() === keyAbsen) ||
                (m.username && String(p.username || '').trim().toLowerCase() === String(m.username).trim().toLowerCase());
              const matchMapel = !p.mapel || String(p.mapel || '').trim().toLowerCase() === recMapel.toLowerCase();
              return matchUser && matchMapel;
            });
            const lastPesan = riwayatPesan.length > 0 ? riwayatPesan[riwayatPesan.length - 1] : null;

            let pesanStatusHtml = '';
            if (lastPesan) {
              const statusPesan = String(lastPesan.statusPesan || lastPesan.status || '').trim().toUpperCase();
              const isiBalas = String(lastPesan.isiBalasan || lastPesan.balasan || '').trim();
              const jamBalas = String(lastPesan.waktuBalasWib || lastPesan.waktuBalas || lastPesan.jamBalas || '').trim();
              if (statusPesan === 'SUDAH_DIBALAS' || statusPesan === 'DIBALAS' || isiBalas !== '') {
                pesanStatusHtml = `
                  <div style="margin-top:5px; white-space:normal; max-width:250px;">
                    <span class="badge badge-online" style="display:inline-block; text-align:left; white-space:normal; line-height:1.35;">
                      ✔ Dibalas: "${escapeHtml(isiBalas)}"${jamBalas ? ' (' + escapeHtml(jamBalas) + ' WIB)' : ''}
                    </span>
                  </div>`;
              } else {
                pesanStatusHtml = `
                  <div style="margin-top:5px;">
                    <span class="badge badge-abk" style="background:#fef3c7; color:#92400e; border:1px solid #f59e0b;">
                      ⏳ Menunggu Balasan
                    </span>
                  </div>`;
              }
            }

            aksiHtml = `
              <div style="display:flex; flex-wrap:wrap; gap:4px; align-items:center;">
                <button type="button" class="btn btn-primary btn-sm" onclick="bukaModalKirimPesanPengawas('${safeMapel}','${safeAbsen}','${escapeJsAttr(m.username || '')}','${escapeJsAttr(m.nama)}')">💬 Kirim Pesan</button>
                <button type="button" class="btn btn-success btn-sm" onclick="aksiPaksaKumpulkan('${safeMapel}','${safeAbsen}','${escapeJsAttr(m.nama)}')">✔ Paksa Kumpulkan</button>
                <button type="button" class="btn btn-danger btn-sm" onclick="aksiResetMurid('${safeMapel}','${safeAbsen}','${escapeJsAttr(m.nama)}')">↻ Reset</button>
              </div>
              ${pesanStatusHtml}
            `;
          } else {
            jmlSelesai++;
            statusBadge = '<span class="badge badge-online">✓ Selesai</span>';
            nilaiStr = '<strong>' + rec.nilaiAkhir + '</strong>';
            const ljmTargetKey = escapeJsAttr(String(rec.rowIndex || m.noAbsen));
            aksiHtml = `<button type="button" class="btn btn-outline btn-sm" onclick="proctorState.selectedMapel='${safeMapel}'; bukaLjmMurid('${ljmTargetKey}')">📄 LJM</button>`;
            if (unlockResetSelesai) {
              aksiHtml += ` <button type="button" class="btn btn-danger btn-sm" onclick="aksiResetMurid('${safeMapel}','${safeAbsen}','${escapeJsAttr(m.nama)}')">↻ Reset Darurat</button>`;
            }
          }

          rowsHtmlArr.push(`
            <tr>
              <td><strong>${idxRec === 0 ? escapeHtml(m.noAbsen) : '↳'}</strong></td>
              <td>${escapeHtml(m.nama)} ${isAbkMurid ? '<span class="badge badge-abk">ABK</span>' : ''}</td>
              <td>${mapelSesiHtml}</td>
              <td>${statusBadge}</td>
              <td>${progresBadgesHtml}</td>
              <td>${durasiStr}</td>
              <td>${tabStr}</td>
              <td>${nilaiStr}</td>
              <td style="white-space:nowrap;">${aksiHtml}</td>
            </tr>`);
        });
      });

      const totalSesiAktif = jmlMengerjakan + jmlSelesai;
      const bannerIdleHtml = totalSesiAktif === 0
        ? `<div style="margin-bottom:12px; padding:12px 16px; border-radius:10px; background:#f8fafc; border:1.5px dashed #94a3b8; color:#334155; font-weight:700; font-size:0.9rem; display:flex; align-items:center; gap:8px;">
            <span>🌙 Tidak ada sesi ujian yang sedang berlangsung saat ini.</span>
          </div>`
        : '';

      const resetLockBtnHtml = unlockResetSelesai
        ? `<button type="button" class="btn btn-danger btn-sm" onclick="toggleKunciResetSelesaiMonitor()" title="Klik untuk mengunci kembali tombol Reset pada peserta yang sudah selesai">
            🔓 Kunci Reset Selesai: NONAKTIF (Mode Darurat)
          </button>`
        : `<button type="button" class="btn btn-outline btn-sm" style="border-color:#16a34a; color:#15803d; background:#f0fdf4; font-weight:800;" onclick="toggleKunciResetSelesaiMonitor()" title="Tombol Reset disembunyikan untuk sesi Selesai agar hasil ujian aman">
            🔒 Kunci Reset Selesai: AKTIF
          </button>`;

      document.getElementById('proctorContentContainer').innerHTML = `
        <div class="kpi-grid">
          <div class="kpi-box"><div class="kpi-label">Total Peserta</div><div class="kpi-val">${muridSorted.length}</div></div>
          <div class="kpi-box" style="background:#fef3c7;"><div class="kpi-label">Sedang Mengerjakan</div><div class="kpi-val" style="color:#b45309;">${jmlMengerjakan}</div></div>
          <div class="kpi-box" style="background:#dcfce7;"><div class="kpi-label">Baru Selesai (Aktif)</div><div class="kpi-val" style="color:#15803d;">${jmlSelesai}</div></div>
          <div class="kpi-box"><div class="kpi-label">Stand-by</div><div class="kpi-val" style="color:#64748b;">${jmlStandBy}</div></div>
        </div>

        <div class="card" style="margin-bottom:16px;">
          <div style="display:flex; flex-wrap:wrap; align-items:flex-start; justify-content:space-between; gap:14px;">
            <div style="flex:1; min-width:260px;">
              <strong>Kontrol Token Ujian Otomatis &amp; Sesi Aktif</strong>
              <div style="margin-top:6px; display:flex; flex-wrap:wrap; align-items:center; gap:8px;">
                <span style="font-size:0.86rem; color:var(--muted);">Token Login Murid:</span>
                <span style="background:#eff6ff; border:1.5px solid #93c5fd; color:var(--primary-dark); font-weight:900; font-size:1.12rem; letter-spacing:2px; padding:3px 12px; border-radius:8px;">
                  ${escapeHtml(d.config.Token_Ujian || 'TIDAK')}
                </span>
                <span id="proctorTokenCountdown" class="badge badge-info">Menghitung...</span>
              </div>
              <div style="font-size:0.8rem; color:var(--muted); margin-top:6px;">
                Mapel Aktif Login Murid: <strong>${escapeHtml(d.config.Mapel_Aktif || 'SEMUA')}</strong>
                ${String(d.config.Mode_Override_Mapel || 'TIDAK').toUpperCase() === 'YA'
                  ? '<span class="badge badge-abk" style="margin-left:4px;">Override Manual</span>'
                  : (String(d.config.Sinkron_Jadwal_Otomatis || 'YA').toUpperCase() === 'YA'
                    ? '<span class="badge badge-online" style="margin-left:4px;">Sinkron Jadwal</span>'
                    : '')}
                • Kirim Ulang: <strong>${escapeHtml(d.config.Izinkan_Kirim_Ulang || 'TIDAK')}</strong>
              </div>
            </div>

            <div style="display:flex; flex-direction:column; gap:8px; align-items:flex-end;">
              <div style="display:flex; flex-wrap:wrap; align-items:center; gap:6px; background:#f8fafc; border:1px solid #e2e8f0; padding:6px 10px; border-radius:9px;">
                <label style="font-size:0.78rem; font-weight:700; color:#334155;">Rotasi Token:</label>
                <select id="selectTokenAutoMode" style="padding:4px 7px; border:1px solid #cbd5e1; border-radius:6px; font-size:0.8rem; font-weight:700;">
                  <option value="YA" ${String(d.config.Token_Auto_Aktif || 'YA').toUpperCase() === 'YA' ? 'selected' : ''}>Otomatis</option>
                  <option value="TIDAK" ${String(d.config.Token_Auto_Aktif || 'YA').toUpperCase() !== 'YA' ? 'selected' : ''}>Manual</option>
                </select>
                <label style="font-size:0.78rem; font-weight:700; color:#334155;">Jeda (Mnt):</label>
                <input type="number" id="inputTokenIntervalMenit" min="1" max="180" value="${Math.max(1, Number(d.config.Token_Interval_Menit || 10))}"
                  style="width:58px; padding:4px 6px; border:1px solid #cbd5e1; border-radius:6px; font-size:0.82rem; font-weight:800; text-align:center;" />
                <button type="button" class="btn btn-primary btn-sm" onclick="aksiSimpanPengaturanToken()">💾 Terapkan</button>
              </div>

              <div style="display:flex; gap:8px; flex-wrap:wrap;">
                <button type="button" class="btn btn-warning btn-sm" onclick="aksiAcakTokenBaru()">🔑 Ganti Token Sekarang</button>
                <button type="button" class="btn btn-outline btn-sm" onclick="aksiNonaktifkanToken()">🔓 Matikan Token</button>
              </div>
            </div>
          </div>
        </div>

        <div class="card">
          <div style="display:flex; flex-wrap:wrap; align-items:center; justify-content:space-between; gap:10px; margin-bottom:12px;">
            <div>
              <h3 style="margin:0; font-size:1rem;">Pemantauan Ujian Berlangsung — Lintas Mata Pelajaran &amp; Agenda</h3>
              <div style="font-size:0.78rem; color:var(--muted); margin-top:2px;">
                Menampilkan sesi aktif terjadwal (+15 mnt toleransi) serta pengerjaan &amp; perbaikan (+30 mnt pasca kirim).
              </div>
            </div>
            <div>${resetLockBtnHtml}</div>
          </div>

          ${bannerIdleHtml}

          <div class="table-wrap">
            <table class="data-table">
              <thead>
                <tr>
                  <th>Absen</th>
                  <th>Nama Peserta</th>
                  <th>Mata Pelajaran &amp; Sesi</th>
                  <th>Status</th>
                  <th>Progres Nomor Soal</th>
                  <th>Durasi</th>
                  <th>Pindah Tab</th>
                  <th>Nilai</th>
                  <th>Kontrol Proktor</th>
                </tr>
              </thead>
              <tbody>${rowsHtmlArr.join('') || '<tr><td colspan="9" style="text-align:center;">Belum ada data peserta.</td></tr>'}</tbody>
            </table>
          </div>
        </div>

        ${buildPanelCctvBerkalaMonitor(d, aktifByAbsen)}
      `;
      updateTampilanCountdownToken();

      // Pertahankan floating callout grid nomor jika sedang dibuka saat auto-refresh berjalan
      if (proctorState.gridCallout && proctorState.gridCallout.noAbsen && proctorState.gridCallout.mapel) {
        isiDanPosisikanProctorGridCallout(proctorState.gridCallout.noAbsen, proctorState.gridCallout.mapel, null);
      }
    }

    function mulaiCountdownTokenProktor() {
      clearInterval(tokenCountdownInterval);
      updateTampilanCountdownToken();
      tokenCountdownInterval = setInterval(() => {
        if (appState.phase !== 'PROCTOR' || !proctorState.data) {
          clearInterval(tokenCountdownInterval);
          return;
        }
        updateTampilanCountdownToken();
      }, 1000);
    }

    function updateTampilanCountdownToken() {
      const badge = document.getElementById('proctorTokenCountdown');
      if (!badge || !proctorState.data || !proctorState.data.config) return;

      const cfg = proctorState.data.config;
      const tokenVal = String(cfg.Token_Ujian || 'TIDAK').trim().toUpperCase();
      const autoAktif = String(cfg.Token_Auto_Aktif || 'YA').trim().toUpperCase() === 'YA';
      const intervalMnt = Math.max(1, Number(cfg.Token_Interval_Menit || 10));

      if (tokenVal === 'TIDAK' || tokenVal === '') {
        badge.className = 'badge';
        badge.style.background = '#e2e8f0';
        badge.style.color = '#475569';
        badge.textContent = 'Token Nonaktif';
        return;
      }

      if (!autoAktif) {
        badge.className = 'badge badge-abk';
        badge.textContent = 'Mode Manual (Tetap)';
        return;
      }

      const estServerNow = Date.now() + serverClockOffsetMs;
      const nextChange = Number(proctorState.data.tokenNextChangeMs || (estServerNow + intervalMnt * 60000));
      const diffSec = Math.max(0, Math.floor((nextChange - estServerNow) / 1000));

      const m = Math.floor(diffSec / 60);
      const s = diffSec % 60;
      badge.className = diffSec <= 30 ? 'badge badge-offline' : 'badge badge-online';
      badge.textContent = '⏱ Ganti otomatis dlm ' + String(m).padStart(2, '0') + ':' + String(s).padStart(2, '0') + ' (' + intervalMnt + ' mnt)';

      if (diffSec === 0 && !tokenAutoRotating) {
        tokenAutoRotating = true;
        google.script.run
          .withSuccessHandler(() => {
            tokenAutoRotating = false;
            muatDataProktor(false);
          })
          .withFailureHandler(() => {
            tokenAutoRotating = false;
          })
          .rotateTokenOtomatis({ forceNewToken: true, intervalMenit: intervalMnt, autoAktif: 'YA' });
      }
    }

    function aksiSimpanPengaturanToken() {
      const autoMode = document.getElementById('selectTokenAutoMode').value;
      const intervalVal = Math.max(1, Number(document.getElementById('inputTokenIntervalMenit').value || 10));
      google.script.run
        .withSuccessHandler(res => {
          muatDataProktor(false);
          bukaDialogCbt({
            type: 'success',
            title: 'Pengaturan Token Disimpan',
            message: autoMode === 'YA'
              ? 'Rotasi token otomatis aktif setiap ' + intervalVal + ' menit.'
              : 'Rotasi otomatis dimatikan. Token saat ini bersifat tetap sampai diganti manual.',
            confirmText: 'OK'
          });
        })
        .rotateTokenOtomatis({
          autoAktif: autoMode,
          intervalMenit: intervalVal,
          resetTimer: true
        });
    }

    function aksiAcakTokenBaru() {
      const intervalEl = document.getElementById('inputTokenIntervalMenit');
      const autoEl = document.getElementById('selectTokenAutoMode');
      const intervalVal = intervalEl ? Math.max(1, Number(intervalEl.value || 10)) : 10;
      const autoMode = autoEl ? autoEl.value : 'YA';

      google.script.run
        .withSuccessHandler(res => {
          muatDataProktor(false);
          bukaDialogCbt({
            type: 'success',
            title: 'Token Ujian Diperbarui',
            message: 'Token ujian baru aktif: ' + (res && res.token ? res.token : '') + '. Hitung mundur rotasi diulang dari ' + intervalVal + ' menit.',
            confirmText: 'OK'
          });
        })
        .rotateTokenOtomatis({
          forceNewToken: true,
          intervalMenit: intervalVal,
          autoAktif: autoMode
        });
    }

    function aksiNonaktifkanToken() {
      google.script.run
        .withSuccessHandler(() => {
          muatDataProktor(false);
          bukaDialogCbt({
            type: 'success',
            title: 'Token Dinonaktifkan',
            message: 'Peserta kini dapat masuk tanpa memerlukan token ujian.',
            confirmText: 'OK'
          });
        })
        .saveProctorConfig({ Token_Ujian: 'TIDAK', Token_Auto_Aktif: 'TIDAK' });
    }

    function aksiResetMurid(mapel, noAbsen, nama) {
      bukaDialogCbt({
        type: 'warning',
        title: 'Reset Sesi Peserta?',
        message: 'Data pengerjaan/draf milik ' + nama + ' pada mapel ' + mapel + ' akan dihapus agar murid dapat mengerjakan ulang dari awal.',
        cancelText: 'Batal',
        confirmText: 'Ya, Reset Sesi',
        onConfirm: () => {
          google.script.run
            .withSuccessHandler(() => muatDataProktor(true))
            .proctorResetSiswa({ mapel: mapel, noAbsen: noAbsen });
        }
      });
    }

    function aksiPaksaKumpulkan(mapel, noAbsen, nama) {
      bukaDialogCbt({
        type: 'warning',
        title: 'Paksa Kumpulkan Draf?',
        message: 'Draf jawaban terakhir milik ' + nama + ' akan dikoreksi dan dikunci sebagai hasil akhir.',
        cancelText: 'Batal',
        confirmText: 'Ya, Kumpulkan',
        onConfirm: () => {
          google.script.run
            .withSuccessHandler(res => {
              if (res && res.success) muatDataProktor(true);
              else bukaDialogCbt({ type: 'error', title: 'Gagal', message: (res && res.message) || 'Gagal memproses draf.', confirmText: 'Tutup' });
            })
            .proctorForceSubmitDraft({ mapel: mapel, noAbsen: noAbsen });
        }
      });
    }

    function toggleTampilanCctvMonitor() {
      if (typeof proctorState.cctvActive !== 'boolean') {
        proctorState.cctvActive = true;
      }
      proctorState.cctvActive = !proctorState.cctvActive;
      renderTabMonitor();
    }

    function buildPanelCctvBerkalaMonitor(d, aktifByAbsen) {
      const cctvAktif = proctorState.cctvActive !== false;
      const rawCctvList = Array.isArray(d.cctvList) ? d.cctvList : [];

      const activeDraftKeys = new Set();
      Object.keys(aktifByAbsen || {}).forEach(absKey => {
        (aktifByAbsen[absKey] || []).forEach(rec => {
          if (String(rec.status || '').trim().toUpperCase() === 'DRAFT_AKTIF') {
            activeDraftKeys.add(String(absKey).trim());
            if (rec.username) activeDraftKeys.add(String(rec.username).trim().toLowerCase());
          }
        });
      });

      const filteredCctv = rawCctvList.filter(item => {
        const abs = String(item.noAbsen || '').trim();
        const usr = String(item.username || '').trim().toLowerCase();
        return (abs && activeDraftKeys.has(abs)) || (usr && activeDraftKeys.has(usr));
      });

      const toggleBtnHtml = cctvAktif
        ? `<button type="button" class="btn btn-warning btn-sm" onclick="toggleTampilanCctvMonitor()">⏸ Jeda Tampilan CCTV</button>`
        : `<button type="button" class="btn btn-primary btn-sm" onclick="toggleTampilanCctvMonitor()">▶ Aktifkan Tampilan CCTV</button>`;

      let bodyCctvHtml = '';
      if (!cctvAktif) {
        bodyCctvHtml = `
          <div style="padding:18px; border-radius:10px; background:#f8fafc; border:1.5px dashed #cbd5e1; text-align:center; color:#475569; font-size:0.86rem;">
            ⏸ <strong>Tampilan CCTV Dijeda.</strong> Klik tombol <em>Aktifkan Tampilan CCTV</em> di kanan atas untuk menampilkan tangkapan kamera peserta secara berkala.
          </div>`;
      } else if (filteredCctv.length === 0) {
        bodyCctvHtml = `
          <div style="padding:18px; border-radius:10px; background:#f8fafc; border:1.5px dashed #cbd5e1; text-align:center; color:#64748b; font-size:0.86rem;">
            📷 Belum ada tangkapan kamera dari peserta yang sedang mengerjakan saat ini.
          </div>`;
      } else {
        const cardsHtml = filteredCctv.map(cam => {
          const rawImg = String(cam.dataFotoBase64 || cam.fotoUrl || cam.snapshot || '').trim();
          const imgSrc = rawImg.startsWith('data:image') || rawImg.startsWith('http')
            ? rawImg
            : (rawImg ? 'data:image/jpeg;base64,' + rawImg : '');
          const jamTangkap = String(cam.waktuWib || cam.jamTangkap || cam.waktu || cam.timestamp || '-').trim();

          return `
            <div style="border:1px solid #cbd5e1; border-radius:10px; overflow:hidden; background:#ffffff; box-shadow:0 1px 3px rgba(15,23,42,0.06);">
              <div style="background:#0f172a; aspect-ratio:4/3; display:flex; align-items:center; justify-content:center; overflow:hidden;">
                ${imgSrc
                  ? `<img src="${escapeHtml(imgSrc)}" alt="CCTV ${escapeHtml(cam.namaMurid || '')}" style="width:100%; height:100%; object-fit:cover; display:block;" loading="lazy" />`
                  : `<span style="color:#94a3b8; font-size:0.78rem;">Tidak ada gambar</span>`}
              </div>
              <div style="padding:9px 10px;">
                <div style="font-weight:800; font-size:0.84rem; color:var(--primary-dark); white-space:nowrap; overflow:hidden; text-overflow:ellipsis;" title="${escapeHtml(cam.namaMurid || '')}">
                  #${escapeHtml(cam.noAbsen || '-')} • ${escapeHtml(cam.namaMurid || 'Peserta')}
                </div>
                <div style="font-size:0.76rem; color:#334155; font-weight:600; margin-top:2px;">
                  📚 ${escapeHtml(cam.mapel || '-')}
                </div>
                <div style="font-size:0.72rem; color:#15803d; font-weight:700; margin-top:3px;">
                  🕒 ${escapeHtml(jamTangkap)} WIB
                </div>
              </div>
            </div>`;
        }).join('');

        bodyCctvHtml = `
          <div style="display:grid; grid-template-columns:repeat(auto-fill, minmax(195px, 1fr)); gap:12px;">
            ${cardsHtml}
          </div>`;
      }

      return `
        <div class="card" style="margin-top:16px;">
          <div style="display:flex; flex-wrap:wrap; align-items:center; justify-content:space-between; gap:10px; margin-bottom:12px;">
            <div>
              <h3 style="margin:0; font-size:1rem;">📹 Pemantauan Kamera Peserta (CCTV Berkala)</h3>
              <div style="font-size:0.78rem; color:var(--muted); margin-top:2px;">
                Snapshot kamera depan peserta diperbarui otomatis setiap 20 detik selama ujian berlangsung.
              </div>
            </div>
            <div style="display:flex; align-items:center; gap:8px;">
              <span class="badge ${cctvAktif ? 'badge-online' : ''}" style="${cctvAktif ? '' : 'background:#e2e8f0; color:#475569;'}">
                ${cctvAktif ? '● Aktif (' + filteredCctv.length + ' Kamera)' : '⏸ Dijeda'}
              </span>
              ${toggleBtnHtml}
            </div>
          </div>
          ${bodyCctvHtml}
        </div>`;
    }

    function bukaModalKirimPesanPengawas(mapel, noAbsen, username, namaMurid) {
      let modal = document.getElementById('modalKirimPesanPengawas');
      if (!modal) {
        modal = document.createElement('div');
        modal.id = 'modalKirimPesanPengawas';
        modal.className = 'modal-backdrop';
        modal.innerHTML = `
          <div class="modal-card" style="max-width:480px; text-align:left;">
            <h3 style="margin:0 0 4px; color:var(--primary-dark);">💬 Kirim Pesan Peringatan ke Peserta</h3>
            <p id="pesanPengawasTargetInfo" style="margin:0 0 12px; font-size:0.84rem; color:var(--muted);"></p>
            <div class="form-group">
              <label for="inputIsiPesanPengawas">Isi Pesan Peringatan *</label>
              <textarea id="inputIsiPesanPengawas" class="form-control" rows="3" placeholder="Contoh: Harap tetap fokus pada layar ujian dan jangan berpindah tab browser..."></textarea>
            </div>
            <div id="pesanPengawasErrorBox" style="display:none; color:#991b1b; background:#fef2f2; border:1px solid #fca5a5; padding:7px 10px; border-radius:8px; font-size:0.8rem; font-weight:600; margin-bottom:10px;"></div>
            <div class="modal-actions">
              <button type="button" class="btn btn-outline" id="btnBatalKirimPesanPengawas" onclick="tutupModalKirimPesanPengawas()">Batal</button>
              <button type="button" class="btn btn-primary" id="btnSubmitKirimPesanPengawas">Kirim Pesan</button>
            </div>
          </div>`;
        document.body.appendChild(modal);
      }

      const infoEl = document.getElementById('pesanPengawasTargetInfo');
      const txtEl = document.getElementById('inputIsiPesanPengawas');
      const errEl = document.getElementById('pesanPengawasErrorBox');
      const btnSubmit = document.getElementById('btnSubmitKirimPesanPengawas');

      if (infoEl) {
        infoEl.innerHTML = `Tujuan: <strong>#${escapeHtml(noAbsen)} — ${escapeHtml(namaMurid)}</strong> • Mapel: <strong>${escapeHtml(mapel)}</strong>`;
      }
      if (txtEl) txtEl.value = '';
      if (errEl) { errEl.style.display = 'none'; errEl.textContent = ''; }

      btnSubmit.disabled = false;
      btnSubmit.textContent = 'Kirim Pesan';
      btnSubmit.onclick = () => {
        const isiPesan = String(txtEl.value || '').trim();
        if (!isiPesan) {
          errEl.textContent = '⚠️ Isi pesan peringatan tidak boleh kosong.';
          errEl.style.display = 'block';
          txtEl.focus();
          return;
        }
        errEl.style.display = 'none';
        btnSubmit.disabled = true;
        btnSubmit.textContent = 'Mengirim...';

        google.script.run
          .withSuccessHandler(res => {
            btnSubmit.disabled = false;
            btnSubmit.textContent = 'Kirim Pesan';
            if (res && res.success === false) {
              errEl.textContent = '❌ ' + (res.message || 'Gagal mengirim pesan pengawas.');
              errEl.style.display = 'block';
              return;
            }
            tutupModalKirimPesanPengawas();
            muatDataProktor(false);
            bukaDialogCbt({
              type: 'success',
              title: 'Pesan Terkirim',
              message: 'Pesan peringatan telah dikirim ke layar ujian ' + namaMurid + '. Peserta wajib membalas pesan tersebut.',
              confirmText: 'OK'
            });
          })
          .withFailureHandler(err => {
            btnSubmit.disabled = false;
            btnSubmit.textContent = 'Kirim Pesan';
            errEl.textContent = '❌ Gangguan jaringan: ' + ((err && err.message) || 'Gagal mengirim.');
            errEl.style.display = 'block';
          })
          .kirimPesanPengawas({
            noAbsen: noAbsen,
            username: username,
            namaMurid: namaMurid,
            mapel: mapel,
            pengirim: (proctorState.proctor && proctorState.proctor.nama) || 'Proktor / Guru',
            isiPesan: isiPesan
          });
      };

      modal.classList.add('open');
      setTimeout(() => { if (txtEl) txtEl.focus(); }, 100);
    }

    function tutupModalKirimPesanPengawas() {
      const modal = document.getElementById('modalKirimPesanPengawas');
      if (modal) modal.classList.remove('open');
    }

    // =========================================================
    // TAB JADWAL & DAFTAR MAPEL (SINKRONISASI OTOMATIS + OVERRIDE)
    // =========================================================
    function renderTabJadwal() {
      const d = proctorState.data;
      const c = d.config;
      const sinkronAktif = String(c.Sinkron_Jadwal_Otomatis || 'YA').toUpperCase() === 'YA';
      const isOverride = String(c.Mode_Override_Mapel || 'TIDAK').toUpperCase() === 'YA';

      const jadwalRows = (d.jadwalList || []).map(j => {
        let statusBadge = '<span class="badge" style="background:#e2e8f0;color:#475569;">Terjadwal</span>';
        if (j.status !== 'AKTIF') {
          statusBadge = '<span class="badge badge-offline">Nonaktif</span>';
        } else if (j.isActiveNow) {
          statusBadge = '<span class="badge badge-online">🟢 Aktif Saat Ini</span>';
        } else if (j.isToday) {
          statusBadge = '<span class="badge badge-abk">🕒 Hari Ini (Di Luar Jam)</span>';
        } else if (j.tanggal < d.todayYMD) {
          statusBadge = '<span class="badge" style="background:#f1f5f9;color:#64748b;">✓ Selesai</span>';
        }

        const waktuStr = (j.jamMulai || j.jamSelesai)
          ? ((j.jamMulai || '00:00') + ' - ' + (j.jamSelesai || '23:59'))
          : 'Seharian Penuh';

        return `
          <tr>
            <td><strong>${escapeHtml(formatTanggalIndonesia(j.tanggal, true))}</strong></td>
            <td>${escapeHtml(waktuStr)}</td>
            <td><strong>${escapeHtml(j.mapel)}</strong></td>
            <td>${escapeHtml(j.keterangan || '-')}</td>
            <td>${statusBadge}</td>
            <td style="white-space:nowrap;">
              <button type="button" class="btn btn-outline btn-sm" onclick="bukaModalEditJadwal(${j.rowIndex})">✎ Ubah</button>
              <button type="button" class="btn btn-danger btn-sm" onclick="hapusJadwalKonfirmasi(${j.rowIndex}, '${escapeJsAttr(j.mapel)}')">🗑</button>
            </td>
          </tr>`;
      }).join('');

      const soalCountMap = {};
      (d.soalList || []).forEach(s => {
        soalCountMap[s.mapel] = (soalCountMap[s.mapel] || 0) + 1;
      });

      const mapelRows = (d.daftarMapelList || []).map(m => {
        const jmlSoal = soalCountMap[m.nama] || 0;
        const isCurrentActive = String(c.Mapel_Aktif || '').toLowerCase().split(',').map(x => x.trim()).includes(m.nama.toLowerCase());
        return `
          <tr>
            <td><code>${escapeHtml(m.kode || '-')}</code></td>
            <td><strong>${escapeHtml(m.nama)}</strong> ${isCurrentActive ? '<span class="badge badge-online">Mapel Aktif</span>' : ''}</td>
            <td>${escapeHtml(m.kelompok)}</td>
            <td>${jmlSoal} Butir</td>
            <td><span class="badge ${m.status === 'AKTIF' ? 'badge-info' : 'badge-offline'}">${escapeHtml(m.status)}</span></td>
            <td style="white-space:nowrap;">
              <button type="button" class="btn btn-success btn-sm" onclick="aktifkanMapelOverrideDariDaftar('${escapeJsAttr(m.nama)}')" title="Aktifkan mapel ini sekarang (Override)">🎯 Aktifkan</button>
              <button type="button" class="btn btn-outline btn-sm" onclick="bukaModalEditMapel(${m.rowIndex})">✎</button>
              <button type="button" class="btn btn-danger btn-sm" onclick="hapusMapelKonfirmasi(${m.rowIndex}, '${escapeJsAttr(m.nama)}')">🗑</button>
            </td>
          </tr>`;
      }).join('');

      document.getElementById('proctorContentContainer').innerHTML = `
        <div class="card" style="margin-bottom:16px; border-left:5px solid var(--primary);">
          <div style="display:flex; flex-wrap:wrap; align-items:center; justify-content:space-between; gap:12px;">
            <div>
              <div style="font-size:0.8rem; font-weight:800; color:var(--primary); text-transform:uppercase;">Status Sinkronisasi Jadwal Otomatis</div>
              <div style="margin-top:4px; font-size:0.9rem;">
                Tanggal Server: <strong>${escapeHtml(formatTanggalIndonesia(d.todayYMD, true))}</strong> (${escapeHtml(d.nowHM || '-')} WIB) •
                Mapel Aktif Login Murid: <strong style="color:var(--primary-dark);">${escapeHtml(c.Mapel_Aktif || 'SEMUA')}</strong>
              </div>
              <div style="margin-top:4px; font-size:0.82rem; color:var(--muted);">
                ${isOverride && sinkronAktif
                  ? '⚠️ <strong>Mode Override Manual Aktif:</strong> Proktor mengubah mapel aktif secara manual untuk troubleshooting. Jadwal otomatis akan mengambil alih kembali pada sesi/tanggal jadwal berikutnya.'
                  : (sinkronAktif
                    ? '✅ Sistem otomatis menyinkronkan Mapel Aktif apabila tanggal &amp; jam berjalan cocok dengan Jadwal Tes.'
                    : '⏸ Sinkronisasi jadwal otomatis sedang dimatikan (kontrol penuh secara manual).')}
              </div>
            </div>

            <div style="display:flex; flex-wrap:wrap; gap:8px; align-items:center;">
              <button type="button" class="btn ${sinkronAktif ? 'btn-success' : 'btn-outline'} btn-sm" onclick="toggleSinkronJadwalOtomatis(${!sinkronAktif})">
                ${sinkronAktif ? '🟢 Sinkron Otomatis: AKTIF' : '⚪ Sinkron Otomatis: NONAKTIF'}
              </button>
              ${isOverride && sinkronAktif
                ? `<button type="button" class="btn btn-warning btn-sm" onclick="resetOverrideJadwal()">↺ Kembalikan ke Jadwal Otomatis</button>`
                : `<button type="button" class="btn btn-outline btn-sm" onclick="jalankanSyncJadwalManual()">🔄 Cek &amp; Sinkron Sekarang</button>`}
            </div>
          </div>
        </div>

        <div class="card" style="margin-bottom:16px;">
          <div style="display:flex; flex-wrap:wrap; align-items:center; justify-content:space-between; gap:10px; margin-bottom:12px;">
            <div>
              <h3 style="margin:0; font-size:1.05rem;">1. Jadwal Pelaksanaan Tes</h3>
              <div style="font-size:0.82rem; color:var(--muted);">Atur tanggal dan jam tes per mata pelajaran untuk pergantian mapel aktif otomatis.</div>
            </div>
            <button type="button" class="btn btn-primary btn-sm" onclick="bukaModalTambahJadwal()">+ Tambah Jadwal Tes</button>
          </div>

          <div class="table-wrap">
            <table class="data-table">
              <thead>
                <tr>
                  <th>Tanggal</th>
                  <th>Waktu</th>
                  <th>Mata Pelajaran</th>
                  <th>Keterangan / Sesi</th>
                  <th>Status</th>
                  <th>Aksi</th>
                </tr>
              </thead>
              <tbody>${jadwalRows || '<tr><td colspan="6" style="text-align:center;">Belum ada jadwal tes yang diatur. Klik "+ Tambah Jadwal Tes".</td></tr>'}</tbody>
            </table>
          </div>
        </div>

        <div class="card">
          <div style="display:flex; flex-wrap:wrap; align-items:center; justify-content:space-between; gap:10px; margin-bottom:12px;">
            <div>
              <h3 style="margin:0; font-size:1.05rem;">2. Daftar Mata Pelajaran</h3>
              <div style="font-size:0.82rem; color:var(--muted);">Master daftar mata pelajaran yang tampil di pilihan jadwal dan dropdown Mapel Aktif.</div>
            </div>
            <div style="display:flex; gap:8px; flex-wrap:wrap;">
              <button type="button" class="btn btn-outline btn-sm" onclick="imporMapelDariBank()">📥 Impor dari Bank Soal</button>
              <button type="button" class="btn btn-primary btn-sm" onclick="bukaModalTambahMapel()">+ Tambah Mapel</button>
            </div>
          </div>

          <div class="table-wrap">
            <table class="data-table">
              <thead>
                <tr>
                  <th>Kode</th>
                  <th>Nama Mata Pelajaran</th>
                  <th>Kelompok</th>
                  <th>Bank Soal</th>
                  <th>Status</th>
                  <th>Aksi</th>
                </tr>
              </thead>
              <tbody>${mapelRows || '<tr><td colspan="6" style="text-align:center;">Belum ada daftar mata pelajaran.</td></tr>'}</tbody>
            </table>
          </div>
        </div>
      `;
    }

    function toggleSinkronJadwalOtomatis(aktifkan) {
      google.script.run
        .withSuccessHandler(() => {
          if (aktifkan) {
            jalankanSyncJadwalManual();
          } else {
            muatDataProktor(true);
          }
        })
        .saveProctorConfig({ Sinkron_Jadwal_Otomatis: aktifkan ? 'YA' : 'TIDAK' });
    }

    function jalankanSyncJadwalManual() {
      google.script.run
        .withSuccessHandler(res => {
          muatDataProktor(false);
          bukaDialogCbt({
            type: 'success',
            title: 'Sinkronisasi Jadwal Selesai',
            message: res && res.matchedCount > 0
              ? 'Jadwal hari ini ditemukan! Mapel Aktif disinkronkan ke: ' + res.mapelAktif
              : 'Tidak ada jadwal tes aktif pada tanggal/jam saat ini. Mapel Aktif saat ini: ' + ((res && res.mapelAktif) || '-'),
            confirmText: 'OK'
          });
        })
        .syncJadwalSekarang({ resetOverride: false });
    }

    function resetOverrideJadwal() {
      google.script.run
        .withSuccessHandler(res => {
          muatDataProktor(false);
          bukaDialogCbt({
            type: 'success',
            title: 'Override Manual Dibatalkan',
            message: 'Mapel Aktif dikembalikan mengikuti jadwal tes otomatis (' + ((res && res.mapelAktif) || '-') + ').',
            confirmText: 'OK'
          });
        })
        .syncJadwalSekarang({ resetOverride: true });
    }

    function aktifkanMapelOverrideDariDaftar(namaMapel) {
      google.script.run
        .withSuccessHandler(() => {
          proctorState.selectedMapel = namaMapel;
          muatDataProktor(false);
          bukaDialogCbt({
            type: 'success',
            title: 'Mapel Aktif Diubah',
            message: 'Mapel Aktif pada halaman login murid diatur ke: ' + namaMapel + '.',
            confirmText: 'OK'
          });
        })
        .saveProctorConfig({ Mapel_Aktif: namaMapel });
    }

    function bukaModalTambahMapel() {
      document.getElementById('modalMapelTitle').textContent = 'Tambah Mata Pelajaran';
      document.getElementById('fMapelRowIndex').value = '0';
      document.getElementById('fMapelKode').value = '';
      document.getElementById('fMapelNama').value = '';
      document.getElementById('fMapelKelompok').value = 'Umum';
      document.getElementById('fMapelStatus').value = 'AKTIF';
      document.getElementById('modalFormMapel').classList.add('open');
    }

    function bukaModalEditMapel(rowIndex) {
      const m = (proctorState.data.daftarMapelList || []).find(x => x.rowIndex === rowIndex);
      if (!m) return;
      document.getElementById('modalMapelTitle').textContent = 'Ubah Mata Pelajaran';
      document.getElementById('fMapelRowIndex').value = m.rowIndex;
      document.getElementById('fMapelKode').value = m.kode;
      document.getElementById('fMapelNama').value = m.nama;
      document.getElementById('fMapelKelompok').value = m.kelompok;
      document.getElementById('fMapelStatus').value = m.status;
      document.getElementById('modalFormMapel').classList.add('open');
    }

    function tutupModalFormMapel() {
      document.getElementById('modalFormMapel').classList.remove('open');
    }

    function handleSimpanMapel(e) {
      e.preventDefault();
      const btn = document.getElementById('btnSaveMapel');
      btn.disabled = true;
      btn.textContent = 'Menyimpan...';

      google.script.run
        .withSuccessHandler(res => {
          btn.disabled = false;
          btn.textContent = 'Simpan Mapel';
          tutupModalFormMapel();
          if (res && res.success) muatDataProktor(true);
          else bukaDialogCbt({ type: 'error', title: 'Gagal', message: (res && res.message) || 'Gagal menyimpan mapel.', confirmText: 'Tutup' });
        })
        .saveMapelItem({
          rowIndex: Number(document.getElementById('fMapelRowIndex').value || 0),
          kode: document.getElementById('fMapelKode').value,
          nama: document.getElementById('fMapelNama').value,
          kelompok: document.getElementById('fMapelKelompok').value,
          status: document.getElementById('fMapelStatus').value
        });
    }

    function hapusMapelKonfirmasi(rowIndex, nama) {
      bukaDialogCbt({
        type: 'warning',
        title: 'Hapus Mapel ' + nama + '?',
        message: 'Mata pelajaran akan dihapus dari Daftar_Mapel (butir soal di Bank_Soal tidak ikut terhapus).',
        cancelText: 'Batal',
        confirmText: 'Ya, Hapus',
        onConfirm: () => {
          google.script.run
            .withSuccessHandler(() => muatDataProktor(true))
            .deleteMapelItem(rowIndex);
        }
      });
    }

    function imporMapelDariBank() {
      google.script.run
        .withSuccessHandler(res => {
          muatDataProktor(false);
          bukaDialogCbt({
            type: 'success',
            title: 'Impor Mapel Selesai',
            message: 'Berhasil menambahkan ' + ((res && res.added) || 0) + ' mata pelajaran baru dari Bank_Soal.',
            confirmText: 'OK'
          });
        })
        .imporMapelDariBankSoal();
    }

    function isiDropdownMapelJadwal(selectedVal) {
      const sel = document.getElementById('fJadwalMapel');
      const list = proctorState.data.mapelList || [];
      sel.innerHTML = '';
      if (list.length === 0) {
        sel.innerHTML = '<option value="">-- Tambahkan Mapel Terlebih Dahulu --</option>';
        return;
      }
      list.forEach(m => {
        const opt = document.createElement('option');
        opt.value = m;
        opt.textContent = m;
        if (selectedVal && m === selectedVal) opt.selected = true;
        sel.appendChild(opt);
      });
    }

    function bukaModalTambahJadwal() {
      document.getElementById('modalJadwalTitle').textContent = 'Tambah Jadwal Tes';
      document.getElementById('fJadwalRowIndex').value = '0';
      document.getElementById('fJadwalTanggal').value = proctorState.data.todayYMD || '';
      document.getElementById('fJadwalJamMulai').value = '';
      document.getElementById('fJadwalJamSelesai').value = '';
      isiDropdownMapelJadwal(proctorState.selectedMapel);
      document.getElementById('fJadwalKeterangan').value = '';
      document.getElementById('fJadwalStatus').value = 'AKTIF';
      document.getElementById('modalFormJadwal').classList.add('open');
    }

    function bukaModalEditJadwal(rowIndex) {
      const j = (proctorState.data.jadwalList || []).find(x => x.rowIndex === rowIndex);
      if (!j) return;
      document.getElementById('modalJadwalTitle').textContent = 'Ubah Jadwal Tes';
      document.getElementById('fJadwalRowIndex').value = j.rowIndex;
      document.getElementById('fJadwalTanggal').value = j.tanggal;
      document.getElementById('fJadwalJamMulai').value = j.jamMulai || '';
      document.getElementById('fJadwalJamSelesai').value = j.jamSelesai || '';
      isiDropdownMapelJadwal(j.mapel);
      document.getElementById('fJadwalKeterangan').value = j.keterangan || '';
      document.getElementById('fJadwalStatus').value = j.status;
      document.getElementById('modalFormJadwal').classList.add('open');
    }

    function tutupModalFormJadwal() {
      document.getElementById('modalFormJadwal').classList.remove('open');
    }

    function handleSimpanJadwal(e) {
      e.preventDefault();
      const btn = document.getElementById('btnSaveJadwal');
      btn.disabled = true;
      btn.textContent = 'Menyimpan...';

      google.script.run
        .withSuccessHandler(res => {
          btn.disabled = false;
          btn.textContent = 'Simpan Jadwal';
          tutupModalFormJadwal();
          if (res && res.success) muatDataProktor(true);
          else bukaDialogCbt({ type: 'error', title: 'Gagal', message: (res && res.message) || 'Gagal menyimpan jadwal.', confirmText: 'Tutup' });
        })
        .saveJadwalItem({
          rowIndex: Number(document.getElementById('fJadwalRowIndex').value || 0),
          tanggal: document.getElementById('fJadwalTanggal').value,
          jamMulai: document.getElementById('fJadwalJamMulai').value,
          jamSelesai: document.getElementById('fJadwalJamSelesai').value,
          mapel: document.getElementById('fJadwalMapel').value,
          keterangan: document.getElementById('fJadwalKeterangan').value,
          status: document.getElementById('fJadwalStatus').value
        });
    }

    function hapusJadwalKonfirmasi(rowIndex, mapel) {
      bukaDialogCbt({
        type: 'warning',
        title: 'Hapus Jadwal ' + mapel + '?',
        message: 'Jadwal tes ini akan dihapus dari sheet Jadwal_Tes.',
        cancelText: 'Batal',
        confirmText: 'Ya, Hapus',
        onConfirm: () => {
          google.script.run
            .withSuccessHandler(() => muatDataProktor(true))
            .deleteJadwalItem(rowIndex);
        }
      });
    }

    // =========================================================
    // TAB 2: MANAJEMEN BUTIR SOAL (TAMBAH, UBAH, HAPUS, BATCH, PRATINJAU)
    // =========================================================
    function renderTabSoal() {
      const d = proctorState.data;
      const mapel = proctorState.selectedMapel;
      const soalMapel = d.soalList.filter(s => s.mapel === mapel).sort((a, b) => a.no - b.no);

      const rowsHtml = soalMapel.map(s => {
        const ringkasan = (s.stimulus ? '[' + s.stimulus.slice(0, 40) + '...] ' : '') + s.pertanyaan;
        const ringkasanPotong = ringkasan.slice(0, 120) + (ringkasan.length > 120 ? '...' : '');
        const hasOpsiBergambar = ['PG', 'MCMA', 'BS', 'JODOH'].includes(s.jenis) &&
          [s.opsiA, s.opsiB, s.opsiC, s.opsiD, s.opsiE].some(v => parseKontenOpsi(v).hasImage);
        const badgeOpsiImg = hasOpsiBergambar
          ? ' <span class="badge badge-abk" style="margin-left:4px; font-size:0.7rem;">🖼️ Item Bergambar</span>'
          : '';
        const lastAudit = (auditSoalState && auditSoalState.resultsByRow) ? auditSoalState.resultsByRow[s.rowIndex] : null;
        const badgeAuditRow = lastAudit
          ? (lastAudit.status === 'VALID'
            ? ' <span class="badge badge-online" style="margin-left:4px; font-size:0.7rem;" title="Hasil Audit AI: Sesuai / Valid">🟢 Valid AI</span>'
            : ' <span class="badge badge-abk" style="margin-left:4px; font-size:0.7rem; cursor:pointer;" onclick="bukaModalAuditSoalAI()" title="Klik untuk melihat catatan audit AI">🟠 Perlu Cek AI</span>')
          : '';
        return `
          <tr>
            <td><strong>${s.no}</strong></td>
            <td><span class="badge badge-info">${escapeHtml(s.jenis)}</span></td>
            <td>${renderKontenOpsi(ringkasanPotong, 'Soal No. ' + s.no)}${badgeOpsiImg}${badgeAuditRow}</td>
            <td><strong>${renderKontenOpsi(s.kunci || s.kataKunciUraian || '-', 'Kunci Soal No. ' + s.no)}</strong></td>
            <td>${s.skorMaks}</td>
            <td style="white-space:nowrap;">
              <button type="button" class="btn btn-outline btn-sm" style="border-color:#0284c7; color:#0369a1; padding:5px 8px;" onclick="mulaiAuditSatuSoalAI(${s.rowIndex})" title="Cek Kunci Jawaban & Hasil OCR Soal Ini dengan AI">🔍 Cek</button>
              <button type="button" class="btn btn-outline btn-sm" style="border-color:var(--primary); color:var(--primary);" onclick="bukaPratinjauSatuSoal(${s.rowIndex})" title="Pratinjau tampilan soal ini di layar siswa">👁 Pratinjau</button>
              <button type="button" class="btn btn-outline btn-sm" onclick="bukaModalEditSoal(${s.rowIndex})">✎ Ubah</button>
              <button type="button" class="btn btn-danger btn-sm" onclick="hapusSoalKonfirmasi(${s.rowIndex}, ${s.no})">🗑</button>
            </td>
          </tr>`;
      }).join('');

      document.getElementById('proctorContentContainer').innerHTML = `
        <div class="card">
          <div style="display:flex; flex-wrap:wrap; align-items:center; justify-content:space-between; gap:10px; margin-bottom:14px;">
            <div>
              <h3 style="margin:0; font-size:1.05rem;">Bank Butir Soal — ${escapeHtml(mapel || 'Semua Mapel')}</h3>
              <div style="font-size:0.82rem; color:var(--muted);">Total: <strong>${soalMapel.length}</strong> butir soal tersimpan</div>
            </div>
            <div style="display:flex; gap:8px; flex-wrap:wrap;">
              <button type="button" class="btn btn-outline btn-sm" style="border-color:#0284c7; color:#0369a1; background:#f0f9ff; font-weight:700;" onclick="mulaiAuditSemuaSoalAI()" ${soalMapel.length === 0 ? 'disabled' : ''}>🔍 Cek Kunci &amp; Soal (AI)</button>
              <button type="button" class="btn btn-warning btn-sm" onclick="bukaPratinjauSemuaSoal()" ${soalMapel.length === 0 ? 'disabled' : ''}>👁 Pratinjau Semua Soal</button>
              <button type="button" class="btn btn-primary btn-sm" onclick="bukaModalTambahSoal()">+ Tambah Butir Soal</button>
              <button type="button" class="btn btn-success btn-sm" onclick="bukaModalBatchSoal()">📥 Unggah Batch (Form)</button>
            </div>
          </div>

          <div class="table-wrap">
            <table class="data-table">
              <thead>
                <tr>
                  <th style="width:60px;">No</th>
                  <th style="width:90px;">Tipe</th>
                  <th>Pertanyaan</th>
                  <th>Kunci / Kata Kunci</th>
                  <th style="width:70px;">Skor</th>
                  <th style="width:270px;">Aksi</th>
                </tr>
              </thead>
              <tbody>${rowsHtml || '<tr><td colspan="6" style="text-align:center;">Belum ada butir soal untuk mata pelajaran ini.</td></tr>'}</tbody>
            </table>
          </div>
        </div>
      `;
      renderMatematikaContainer('proctorContentContainer');
    }

    // =========================================================
    // LOGIKA PRATINJAU SOAL GURU (1 SOAL & SEMUA SOAL - TANPA SIMPAN DB)
    // =========================================================
    function normalisasiSoalUntukPratinjau(raw) {
      const jenis = String(raw.jenis || 'PG').trim().toUpperCase();
      const rawOpts = [raw.opsiA, raw.opsiB, raw.opsiC, raw.opsiD, raw.opsiE]
        .map(v => String(v || '').trim())
        .filter(v => v !== '');

      const obj = {
        rowIndex: raw.rowIndex,
        mapel: raw.mapel,
        agenda: raw.agenda,
        no: Number(raw.no || 1),
        jenis: jenis,
        stimulus: String(raw.stimulus || '').trim(),
        pertanyaan: String(raw.pertanyaan || '').trim(),
        kunci: String(raw.kunci || '').trim(),
        kataKunciUraian: String(raw.kataKunciUraian || '').trim(),
        skorMaks: Number(raw.skorMaks || 0),
        gambarUrl: raw.linkGambar || raw.gambarUrl || '',
        opsi: [],
        jodohPremis: [],
        jodohPilihan: []
      };

      if (jenis === 'PG' || jenis === 'MCMA') {
        const letters = ['A', 'B', 'C', 'D', 'E'];
        rawOpts.forEach((txt, idx) => {
          if (idx < letters.length) obj.opsi.push({ kode: letters[idx], teks: txt });
        });
      } else if (jenis === 'BS') {
        obj.opsi = rawOpts;
      } else if (jenis === 'JODOH') {
        const premisArr = [];
        const responArr = [];
        rawOpts.forEach(pairStr => {
          const parts = pairStr.split('==');
          if (parts.length >= 2) {
            premisArr.push(parts[0].trim());
            responArr.push(parts.slice(1).join('==').trim());
          }
        });
        obj.jodohPremis = premisArr;
        obj.jodohPilihan = responArr;
      }
      return obj;
    }

    function siapkanAcakJodohPratinjau(soalArr) {
      const map = {};
      soalArr.forEach(s => {
        if (s.jenis === 'JODOH' && Array.isArray(s.jodohPilihan)) {
          const copy = s.jodohPilihan.slice();
          for (let i = copy.length - 1; i > 0; i--) {
            const j = Math.floor(Math.random() * (i + 1));
            [copy[i], copy[j]] = [copy[j], copy[i]];
          }
          map[s.no] = copy;
        }
      });
      return map;
    }

    function bukaPratinjauSatuSoal(rowIndex) {
      if (!proctorState.data || !Array.isArray(proctorState.data.soalList)) return;
      const raw = proctorState.data.soalList.find(x => x.rowIndex === rowIndex);
      if (!raw) return;

      const normalized = [normalisasiSoalUntukPratinjau(raw)];
      previewState = {
        isOpen: true,
        mode: 'single',
        mapel: raw.mapel || proctorState.selectedMapel || '',
        soalList: normalized,
        currentIndex: 0,
        answers: {},
        flags: {},
        jodohShuffled: siapkanAcakJodohPratinjau(normalized),
        aiResults: {},
        showKey: Boolean(document.getElementById('chkPreviewShowKey').checked)
      };

      document.getElementById('previewSubtitleInfo').textContent =
        'Pratinjau 1 Butir Soal • Mapel: ' + previewState.mapel + ' (Tidak Disimpan ke Database)';
      document.getElementById('modalPreviewSoal').classList.add('open');
      renderPreviewSoalStage();
    }

    function bukaPratinjauSemuaSoal() {
      if (!proctorState.data || !Array.isArray(proctorState.data.soalList)) return;
      const mapel = proctorState.selectedMapel;
      const rawList = proctorState.data.soalList
        .filter(s => s.mapel === mapel)
        .sort((a, b) => a.no - b.no);

      if (rawList.length === 0) {
        bukaDialogCbt({
          type: 'warning',
          title: 'Belum Ada Soal',
          message: 'Tidak ada butir soal pada mata pelajaran ' + (mapel || '-') + ' untuk dipratinjau.',
          confirmText: 'Tutup'
        });
        return;
      }

      const normalized = rawList.map(normalisasiSoalUntukPratinjau);
      previewState = {
        isOpen: true,
        mode: 'all',
        mapel: mapel,
        soalList: normalized,
        currentIndex: 0,
        answers: {},
        flags: {},
        jodohShuffled: siapkanAcakJodohPratinjau(normalized),
        aiResults: {},
        showKey: Boolean(document.getElementById('chkPreviewShowKey').checked)
      };

      document.getElementById('previewSubtitleInfo').textContent =
        'Simulasi Paket Lengkap (' + normalized.length + ' Soal) • Mapel: ' + mapel + ' (Tidak Disimpan ke Database)';
      document.getElementById('modalPreviewSoal').classList.add('open');
      renderPreviewSoalStage();
    }

    function tutupModalPreviewSoal() {
      if ('speechSynthesis' in window) {
        try { window.speechSynthesis.cancel(); } catch (e) {}
      }
      previewState.isOpen = false;
      document.getElementById('modalPreviewSoal').classList.remove('open');
    }

    function togglePreviewShowKey() {
      previewState.showKey = Boolean(document.getElementById('chkPreviewShowKey').checked);
      renderPreviewSoalStage();
    }

    function resetPreviewSimulation() {
      previewState.answers = {};
      previewState.flags = {};
      previewState.aiResults = {};
      previewState.jodohShuffled = siapkanAcakJodohPratinjau(previewState.soalList);
      renderPreviewSoalStage();
    }

    function isSoalPratinjauTerjawab(s) {
      const ans = previewState.answers[s.no];
      if (s.jenis === 'PG') return typeof ans === 'string' && ans !== '';
      if (s.jenis === 'MCMA') return Array.isArray(ans) && ans.length > 0;
      if (s.jenis === 'BS') return Array.isArray(ans) && ans.length === s.opsi.length && ans.every(v => v === 'B' || v === 'S');
      if (s.jenis === 'JODOH') return Array.isArray(ans) && ans.length === s.jodohPremis.length && ans.every(v => v && v.trim() !== '');
      return typeof ans === 'string' && ans.trim().length > 0;
    }

    function hitungEvaluasiSimulasiButir(s, ans) {
      const skorMaks = Number(s.skorMaks || 0);
      const kunciRaw = String(s.kunci || '').trim();

      if (s.jenis === 'PG') {
        const jwb = String(ans || '').trim().toUpperCase();
        if (!jwb) return null;
        return jwb === kunciRaw.toUpperCase() ? skorMaks : 0;
      }
      if (s.jenis === 'MCMA') {
        if (!Array.isArray(ans) || ans.length === 0) return null;
        const dipilihUnique = Array.from(new Set(ans.map(x => String(x || '').trim().toUpperCase()).filter(Boolean)));
        const kunciArr = Array.from(new Set(kunciRaw.toUpperCase().split(',').map(x => x.trim()).filter(Boolean)));
        const totalOpsi = Array.isArray(s.opsi) ? s.opsi.length : 0;
        const poinMaksInt = Math.max(0, Math.round(skorMaks));

        // Lapis 1: Penalti Pilih Semua
        if (totalOpsi > 0 && dipilihUnique.length >= totalOpsi) return 0;

        let benar = 0;
        let salah = 0;
        dipilihUnique.forEach(p => {
          if (kunciArr.includes(p)) benar++;
          else salah++;
        });

        // Lapis 2: Kunci Sempurna
        if (kunciArr.length > 0 && benar === kunciArr.length && salah === 0) {
          return poinMaksInt;
        }

        // Lapis 3: Usaha Parsial (1 poin per opsi benar, bilangan bulat)
        return Math.round(benar);
      }
      if (s.jenis === 'BS') {
        if (!Array.isArray(ans) || ans.every(v => !v)) return null;
        const kunciBS = kunciRaw.toUpperCase().split(',').map(x => x.trim()).filter(Boolean);
        let cocok = 0;
        for (let k = 0; k < kunciBS.length; k++) if (ans[k] === kunciBS[k]) cocok++;
        return kunciBS.length > 0 ? Math.round((cocok / kunciBS.length) * skorMaks * 100) / 100 : 0;
      }
      if (s.jenis === 'JODOH') {
        if (!Array.isArray(ans) || ans.every(v => !v)) return null;
        const normItem = (txt) => String(txt || '')
          .replace(/\[IMG:\s*([^\]]+?)\s*\]/gi, (_, u) => '[img:' + String(u || '').trim().toLowerCase() + ']')
          .replace(/\s+/g, ' ')
          .trim()
          .toLowerCase();
        let cocok = 0;
        s.jodohPilihan.forEach((resp, idx) => {
          if (normItem(ans[idx]) === normItem(resp)) cocok++;
        });
        return s.jodohPilihan.length > 0 ? Math.round((cocok / s.jodohPilihan.length) * skorMaks * 100) / 100 : 0;
      }
      if (s.jenis === 'ISIAN' || s.jenis === 'URAIAN') {
        const aiRes = previewState.aiResults && previewState.aiResults[s.no];
        if (aiRes && !aiRes.loading && typeof aiRes.skor === 'number') {
          return aiRes.skor;
        }
        return null;
      }
      return null;
    }

    function ujiCekSkorAIPreview(noSoal) {
      const s = previewState.soalList.find(x => x.no === noSoal);
      if (!s) return;

      const jwb = String(previewState.answers[s.no] || '').trim();
      if (!jwb) {
        bukaDialogCbt({
          type: 'warning',
          title: 'Jawaban Simulasi Kosong',
          message: 'Silakan ketik terlebih dahulu contoh jawaban siswa pada kolom di atas sebelum menekan tombol Uji Cek Skor AI.',
          confirmText: 'Mengerti'
        });
        return;
      }

      if (typeof google === 'undefined' || !google.script) {
        bukaDialogCbt({
          type: 'error',
          title: 'Server Tidak Terhubung',
          message: 'Pengujian penilaian Gemini AI hanya dapat dijalankan pada Web App Google Apps Script.',
          confirmText: 'Tutup'
        });
        return;
      }

      previewState.aiResults[s.no] = { loading: true };
      renderPreviewSoalStage();

      const kunciAcuan = [s.kunci, s.kataKunciUraian].filter(Boolean).join(' | ');
      google.script.run
        .withSuccessHandler(res => {
          previewState.aiResults[s.no] = {
            loading: false,
            status: (res && res.status) || 'PENDING_AI',
            skor: res && typeof res.skor === 'number' ? Math.round(res.skor) : 0,
            catatan: (res && res.catatan) || 'Tidak ada catatan dari AI.'
          };
          renderPreviewSoalStage();
        })
        .withFailureHandler(err => {
          previewState.aiResults[s.no] = {
            loading: false,
            status: 'PENDING_AI',
            skor: 0,
            catatan: 'Gagal menghubungi Gemini AI: ' + err.message
          };
          renderPreviewSoalStage();
        })
        .evaluasiJawabanAI({
          pertanyaan: s.pertanyaan,
          kunciAcuan: kunciAcuan,
          jawabanSiswa: jwb,
          poinMaksimal: s.skorMaks,
          jenisSoal: s.jenis
        });
    }

    function renderPreviewSoalStage() {
      const stage = document.getElementById('previewExamStage');
      if (!stage || !previewState.isOpen) return;

      const list = previewState.soalList;
      const s = list[previewState.currentIndex];
      if (!s) return;

      const isSingle = previewState.mode === 'single';
      const noLabel = isSingle
        ? ('Soal No. ' + s.no)
        : ('Soal No. ' + s.no + ' / ' + list.length);

      const pilihanJodoh = (previewState.jodohShuffled && previewState.jodohShuffled[s.no]) || s.jodohPilihan || [];
      const bodyHtml = buildSoalBodyHtml(s, previewState.answers[s.no], {
        namePrefix: 'preview',
        mapel: previewState.mapel || s.mapel,
        jodohPilihan: pilihanJodoh,
        showKey: previewState.showKey,
        onPG: 'previewPilihPG',
        onMCMA: 'previewToggleMCMA',
        onBS: 'previewPilihBS',
        onJodoh: 'previewPilihJodoh',
        onTeks: 'previewIsiTeks'
      });

      let aiTestPanelHtml = '';
      if (s.jenis === 'ISIAN' || s.jenis === 'URAIAN') {
        const aiState = (previewState.aiResults && previewState.aiResults[s.no]) || null;
        let aiFeedbackHtml = '';
        if (aiState && !aiState.loading) {
          const isPending = aiState.status === 'PENDING_AI';
          aiFeedbackHtml = `
            <div style="margin-top:8px; padding:9px 11px; border-radius:8px; background:${isPending ? '#fef3c7' : '#eff6ff'}; border:1px solid ${isPending ? '#f59e0b' : '#93c5fd'}; font-size:0.84rem;">
              <div style="font-weight:800; color:${isPending ? '#92400e' : '#1e3a8a'};">
                ${isPending ? '⚠️ Status: PENDING_AI' : '🤖 Hasil Penilaian Gemini AI:'} Skor ${aiState.skor} / ${s.skorMaks} poin
              </div>
              <div style="margin-top:3px; color:#334155;"><strong>Catatan AI:</strong> ${formatPecahanMatematika(aiState.catatan)}</div>
            </div>`;
        }
        aiTestPanelHtml = `
          <div style="margin-top:10px;">
            <button type="button" class="btn btn-primary btn-sm" ${aiState && aiState.loading ? 'disabled' : ''} onclick="ujiCekSkorAIPreview(${s.no})">
              ${aiState && aiState.loading ? '⏳ Menguji Penilaian Gemini AI...' : '🤖 Uji Cek Skor AI'}
            </button>
            ${aiFeedbackHtml}
          </div>`;
      }

      let keyPanelHtml = '';
      if (previewState.showKey) {
        const labelKunci = [s.kunci, s.kataKunciUraian].filter(Boolean).join(' | ') ||
          (s.jenis === 'JODOH' ? s.jodohPilihan.join(' | ') : '-');

        const skorSimulasi = hitungEvaluasiSimulasiButir(s, previewState.answers[s.no]);
        const hintKosong = (s.jenis === 'ISIAN' || s.jenis === 'URAIAN')
          ? 'Ketik contoh jawaban di atas lalu tekan tombol "🤖 Uji Cek Skor AI" untuk menguji koreksi kontekstual Gemini.'
          : 'Klik opsi atau isi jawaban di atas untuk menguji perhitungan skor otomatis.';

        const simStatusHtml = skorSimulasi !== null
          ? `<div style="margin-top:6px; padding-top:6px; border-top:1px dashed #86efac; font-weight:700;">
               Hasil Simulasi Butir Ini: <span style="color:${skorSimulasi >= s.skorMaks && s.skorMaks > 0 ? '#15803d' : '#b45309'};">Skor ${skorSimulasi} / ${s.skorMaks} poin</span>
             </div>`
          : `<div style="margin-top:6px; font-size:0.8rem; color:#166534;">${hintKosong}</div>`;

        keyPanelHtml = `
          <div class="preview-key-box">
            <div style="display:flex; flex-wrap:wrap; justify-content:space-between; align-items:center; gap:8px;">
              <div><strong>🔑 Kunci / Acuan:</strong> ${formatPecahanMatematika(labelKunci)}</div>
              <span class="badge badge-online">Bobot Maks: ${s.skorMaks} Poin</span>
            </div>
            ${simStatusHtml}
          </div>`;
      }

      const isLast = previewState.currentIndex === list.length - 1;
      const footerHtml = isSingle
        ? `
          <div class="soal-footer-nav">
            <button type="button" class="btn btn-outline" onclick="tutupModalPreviewSoal()">← Kembali ke Daftar Soal</button>
            <button type="button" class="btn btn-primary" onclick="bukaPratinjauSemuaSoal()">👁 Simulasi Semua Soal Mapel Ini</button>
          </div>`
        : `
          <div class="soal-footer-nav">
            <button type="button" class="btn btn-outline" ${previewState.currentIndex === 0 ? 'disabled' : ''} onclick="previewPindahSoal(-1)">← Sebelumnya</button>

            <label style="display:inline-flex; align-items:center; gap:6px; background:#fef3c7; border:1px solid #f59e0b; padding:8px 14px; border-radius:10px; font-weight:700; font-size:0.88rem; cursor:pointer;">
              <input type="checkbox" ${previewState.flags[s.no] ? 'checked' : ''} onchange="previewToggleRagu(${s.no}, this.checked)" />
              <span>Ragu-ragu</span>
            </label>

            ${isLast
              ? `<button type="button" class="btn btn-success" onclick="selesaiSimulasiPratinjau()">Selesai Simulasi ✔</button>`
              : `<button type="button" class="btn btn-primary" onclick="previewPindahSoal(1)">Berikutnya →</button>`}
          </div>`;

      const questionCardHtml = `
        <div class="card" style="${isSingle ? 'max-width:820px; margin:0 auto;' : ''}">
          <div class="soal-header">
            <div style="display:flex; align-items:center; gap:8px;">
              <span class="soal-no-badge">${noLabel}</span>
              <span class="soal-type-tag">${getNamaJenisSoal(s.jenis)}</span>
            </div>
            <button type="button" class="btn btn-outline" style="padding:5px 10px; font-size:0.8rem;" onclick="bacakanSoalPreview()" title="Bacakan teks soal">
              🔊 Bacakan
            </button>
          </div>

          ${bodyHtml}
          ${aiTestPanelHtml}
          ${keyPanelHtml}
          ${footerHtml}
        </div>`;

      if (isSingle) {
        stage.innerHTML = questionCardHtml;
      } else {
        const navButtonsHtml = list.map((item, idx) => {
          const cls = ['nav-num'];
          if (previewState.flags[item.no]) cls.push('ragu');
          else if (isSoalPratinjauTerjawab(item)) cls.push('answered');
          if (idx === previewState.currentIndex) cls.push('current');
          return `<button type="button" class="${cls.join(' ')}" onclick="previewLompatSoal(${idx})">${item.no}</button>`;
        }).join('');

        stage.innerHTML = `
          <div class="exam-grid">
            ${questionCardHtml}
            <aside class="card">
              <div style="font-weight:800; font-size:0.95rem; margin-bottom:4px;">Navigasi Nomor Soal</div>
              <div style="font-size:0.78rem; color:var(--muted);">Hijau: Terjawab • Kuning: Ragu • Putih: Kosong</div>
              <div class="nav-grid">${navButtonsHtml}</div>
              <button type="button" class="btn btn-success btn-block" style="margin-top:12px;" onclick="selesaiSimulasiPratinjau()">
                Selesai Simulasi ✔
              </button>
            </aside>
          </div>`;
      }
      renderMatematikaContainer(stage);
    }

    function previewPilihPG(noSoal, kode) {
      previewState.answers[noSoal] = kode;
      renderPreviewSoalStage();
    }

    function previewToggleMCMA(noSoal, kode) {
      const cur = Array.isArray(previewState.answers[noSoal]) ? previewState.answers[noSoal].slice() : [];
      const idx = cur.indexOf(kode);
      if (idx >= 0) cur.splice(idx, 1);
      else cur.push(kode);
      cur.sort();
      previewState.answers[noSoal] = cur;
      renderPreviewSoalStage();
    }

    function previewPilihBS(noSoal, rowIdx, val, totalRows) {
      const cur = Array.isArray(previewState.answers[noSoal]) ? previewState.answers[noSoal].slice() : new Array(totalRows).fill('');
      cur[rowIdx] = val;
      previewState.answers[noSoal] = cur;
      if (previewState.showKey) renderPreviewSoalStage();
      else updatePreviewNavOnly();
    }

    function previewPilihJodoh(noSoal, rowIdx, val, totalRows) {
      const cur = Array.isArray(previewState.answers[noSoal]) ? previewState.answers[noSoal].slice() : new Array(totalRows).fill('');
      cur[rowIdx] = val;
      previewState.answers[noSoal] = cur;
      renderPreviewSoalStage();
    }

    function previewIsiTeks(noSoal, val) {
      previewState.answers[noSoal] = val;
      updatePreviewNavOnly();
    }

    function updatePreviewNavOnly() {
      if (previewState.mode !== 'all') return;
      const btns = document.querySelectorAll('#previewExamStage .nav-grid .nav-num');
      previewState.soalList.forEach((item, idx) => {
        const b = btns[idx];
        if (!b) return;
        b.classList.remove('answered', 'ragu', 'current');
        if (previewState.flags[item.no]) b.classList.add('ragu');
        else if (isSoalPratinjauTerjawab(item)) b.classList.add('answered');
        if (idx === previewState.currentIndex) b.classList.add('current');
      });
    }

    function previewToggleRagu(noSoal, checked) {
      previewState.flags[noSoal] = checked;
      updatePreviewNavOnly();
    }

    function previewPindahSoal(delta) {
      const next = previewState.currentIndex + delta;
      if (next >= 0 && next < previewState.soalList.length) {
        previewState.currentIndex = next;
        renderPreviewSoalStage();
      }
    }

    function previewLompatSoal(idx) {
      if (idx >= 0 && idx < previewState.soalList.length) {
        previewState.currentIndex = idx;
        renderPreviewSoalStage();
      }
    }

    function bacakanSoalPreview() {
      if (!('speechSynthesis' in window)) return;
      window.speechSynthesis.cancel();
      const s = previewState.soalList[previewState.currentIndex];
      if (!s) return;
      const teks = 'Soal nomor ' + s.no + '. ' + (s.stimulus || '') + '. ' + (s.pertanyaan || '');
      const utter = new SpeechSynthesisUtterance(teks);
      utter.lang = 'id-ID';
      utter.rate = 0.95;
      window.speechSynthesis.speak(utter);
    }

    function selesaiSimulasiPratinjau() {
      let terjawab = 0;
      let ragu = 0;
      let kosong = 0;
      let totalPoinDiperoleh = 0;
      let totalPoinMaksimal = 0;

      previewState.soalList.forEach(s => {
        if (previewState.flags[s.no]) ragu++;
        else if (isSoalPratinjauTerjawab(s)) terjawab++;
        else kosong++;

        totalPoinMaksimal += Number(s.skorMaks || 0);
        const skorItem = hitungEvaluasiSimulasiButir(s, previewState.answers[s.no]);
        if (typeof skorItem === 'number' && !isNaN(skorItem)) {
          totalPoinDiperoleh += skorItem;
        }
      });

      const nilaiAkhirSimulasi = totalPoinMaksimal > 0
        ? Math.round((totalPoinDiperoleh / totalPoinMaksimal) * 1000) / 10
        : 0;

      bukaDialogCbt({
        type: 'success',
        title: 'Simulasi Pratinjau Selesai',
        stats: { terjawab: terjawab, ragu: ragu, kosong: kosong },
        message: 'Nilai Akhir Simulasi: ' + nilaiAkhirSimulasi + ' (' + totalPoinDiperoleh + ' / ' + totalPoinMaksimal + ' poin). Data simulasi ini tidak disimpan ke Database_Hasil.',
        cancelText: 'Lanjut Cek Soal',
        confirmText: 'Tutup Pratinjau',
        onConfirm: () => tutupModalPreviewSoal()
      });
    }

    let isUploadingGambarSoal = false;

    function konversiUrlPreviewGambar(url) {
      const raw = String(url || '').trim();
      if (!raw) return '';
      if (/^(data:image\/|blob:)/i.test(raw)) return raw;
      const mFile = raw.match(/\/file\/d\/([a-zA-Z0-9_-]+)/);
      if (mFile) return 'https://lh3.googleusercontent.com/d/' + mFile[1];
      const mIdParam = raw.match(/[?&]id=([a-zA-Z0-9_-]+)/);
      if (mIdParam && /drive\.google\.com/i.test(raw)) {
        return 'https://lh3.googleusercontent.com/d/' + mIdParam[1];
      }
      return raw;
    }

    function formatPesanErrorUploadDrive(rawErr) {
      const msg = rawErr && rawErr.message ? String(rawErr.message) : String(rawErr || 'Terjadi kesalahan saat mengunggah gambar.');
      if (/izin|permission|access|drive/i.test(msg)) {
        return msg + ' Pastikan izin Google Drive pada Web App Apps Script sudah disetujui.';
      }
      return msg;
    }

    function setUiUploadGambarSoal(uploading, statusText) {
      isUploadingGambarSoal = Boolean(uploading);
      const btn = document.getElementById('btnUploadGambarSoal');
      const btnTxt = document.getElementById('btnUploadGambarSoalText');
      const statusEl = document.getElementById('fSoalGambarStatus');
      if (btn) {
        btn.disabled = isUploadingGambarSoal;
        btn.classList.toggle('is-uploading', isUploadingGambarSoal);
      }
      if (btnTxt) btnTxt.textContent = isUploadingGambarSoal ? 'Mengunggah...' : 'Unggah';
      if (statusEl && statusText !== undefined) statusEl.textContent = statusText;
      syncTombolSimpanSoalState();
    }

    function setErrorUploadGambarSoal(errorMsg) {
      const box = document.getElementById('fSoalGambarErrorBox');
      const txt = document.getElementById('fSoalGambarErrorText');
      if (!box || !txt) return;
      if (!errorMsg) {
        box.style.display = 'none';
        txt.textContent = '';
      } else {
        txt.textContent = errorMsg;
        box.style.display = 'flex';
      }
    }

    function refreshPreviewGambarSoal() {
      const inp = document.getElementById('fSoalGambar');
      const wrap = document.getElementById('fSoalGambarPreviewWrap');
      const img = document.getElementById('fSoalGambarPreviewImg');
      if (!inp || !wrap || !img) return;
      const previewUrl = konversiUrlPreviewGambar(inp.value);
      if (!previewUrl) {
        wrap.style.display = 'none';
        img.removeAttribute('src');
        return;
      }
      img.src = previewUrl;
      wrap.style.display = 'flex';
    }

    function triggerPilihGambarSoal() {
      if (isUploadingGambarSoal) return;
      const fileInp = document.getElementById('fSoalGambarFile');
      if (fileInp) {
        fileInp.value = '';
        fileInp.click();
      }
    }

    function hapusGambarSoalInput() {
      const inp = document.getElementById('fSoalGambar');
      const fileInp = document.getElementById('fSoalGambarFile');
      if (inp) inp.value = '';
      if (fileInp) fileInp.value = '';
      setErrorUploadGambarSoal('');
      setUiUploadGambarSoal(false, '');
      refreshPreviewGambarSoal();
    }

    function kompresGambarSoalCanvas(file, maxDim, quality) {
      return new Promise((resolve, reject) => {
        const reader = new FileReader();
        reader.onerror = () => reject(new Error('Gagal membaca file gambar dari perangkat.'));
        reader.onload = (ev) => {
          const img = new Image();
          img.onerror = () => reject(new Error('Berkas gambar tidak valid atau rusak.'));
          img.onload = () => {
            const limit = Number(maxDim) || 1000;
            let w = img.width || limit;
            let h = img.height || limit;
            if (w > limit || h > limit) {
              if (w >= h) {
                h = Math.round((h * limit) / w);
                w = limit;
              } else {
                w = Math.round((w * limit) / h);
                h = limit;
              }
            }
            const canvas = document.createElement('canvas');
            canvas.width = w;
            canvas.height = h;
            const ctx = canvas.getContext('2d');
            const isPng = file.type === 'image/png';
            if (!isPng) {
              ctx.fillStyle = '#ffffff';
              ctx.fillRect(0, 0, w, h);
            }
            ctx.drawImage(img, 0, 0, w, h);

            const outMime = isPng ? 'image/png' : 'image/jpeg';
            const dataUrl = canvas.toDataURL(outMime, Number(quality) || 0.82);
            const base64Data = dataUrl.split(',')[1] || '';
            const baseName = String(file.name || 'gambar_soal').replace(/\.[^.]+$/, '');
            const ext = isPng ? '.png' : '.jpg';
            resolve({
              base64Data: base64Data,
              fileName: baseName + ext,
              mimeType: outMime
            });
          };
          img.src = ev.target.result;
        };
        reader.readAsDataURL(file);
      });
    }

    async function handlePilihFileGambarSoal(event) {
      const file = event && event.target && event.target.files && event.target.files[0];
      if (!file) return;

      if (!file.type || !file.type.startsWith('image/')) {
        setErrorUploadGambarSoal('Format berkas harus berupa gambar (JPG, PNG, atau WebP).');
        event.target.value = '';
        return;
      }

      if (typeof google === 'undefined' || !google.script) {
        setErrorUploadGambarSoal('Unggah gambar otomatis hanya berjalan pada Web App Google Apps Script.');
        return;
      }

      setErrorUploadGambarSoal('');
      setUiUploadGambarSoal(true, 'Mengompres & mengunggah gambar pokok soal ke Google Drive...');

      try {
        const compressed = await kompresGambarSoalCanvas(file, 1000, 0.82);
        google.script.run
          .withSuccessHandler(res => {
            setUiUploadGambarSoal(false, '');
            if (res && res.success && res.url) {
              document.getElementById('fSoalGambar').value = res.url;
              refreshPreviewGambarSoal();
            } else {
              setErrorUploadGambarSoal(formatPesanErrorUploadDrive(res && res.message));
            }
          })
          .withFailureHandler(err => {
            setUiUploadGambarSoal(false, '');
            setErrorUploadGambarSoal(formatPesanErrorUploadDrive(err));
          })
          .uploadGambarSoal(compressed.base64Data, compressed.fileName, compressed.mimeType);
      } catch (err) {
        setUiUploadGambarSoal(false, '');
        setErrorUploadGambarSoal(formatPesanErrorUploadDrive(err));
      }
    }

    const HURUF_OPSI_LIST = ['A', 'B', 'C', 'D', 'E'];

    function isAnyOpsiUploading() {
      const inputs = document.querySelectorAll('#fSoalOpsiDynamicContainer input[data-img-widget-attached="1"]');
      for (let i = 0; i < inputs.length; i++) {
        if (inputs[i]._imgWidget && inputs[i]._imgWidget.isUploading()) return true;
      }
      return false;
    }

    function syncTombolSimpanSoalState() {
      const btnSave = document.getElementById('btnSaveSoal');
      if (btnSave) {
        btnSave.disabled = isUploadingGambarSoal || isAnyOpsiUploading();
      }
    }

    /**
     * Helper universal untuk memasang tombol kamera unggah gambar (kompresi canvas max 600px),
     * penyimpanan inline [IMG:url], pratinjau thumbnail, dan tombol Hapus Gambar pada kotak input mana pun.
     */
    function pasangWidgetGambarOpsi(inputElement) {
      const inputEl = typeof inputElement === 'string' ? document.getElementById(inputElement) : inputElement;
      if (!inputEl || inputEl.dataset.imgWidgetAttached === '1') return;
      inputEl.dataset.imgWidgetAttached = '1';

      const parent = inputEl.parentNode;
      const wrap = document.createElement('div');
      wrap.className = 'opt-input-upload-wrap has-cam-btn';
      parent.insertBefore(wrap, inputEl);
      wrap.appendChild(inputEl);

      const hiddenUrlInp = document.createElement('input');
      hiddenUrlInp.type = 'hidden';
      hiddenUrlInp.className = 'opt-img-url-hidden';
      wrap.appendChild(hiddenUrlInp);

      const fileInp = document.createElement('input');
      fileInp.type = 'file';
      fileInp.accept = 'image/*';
      fileInp.hidden = true;
      wrap.appendChild(fileInp);

      const camBtn = document.createElement('button');
      camBtn.type = 'button';
      camBtn.className = 'btn-opt-cam-upload';
      camBtn.title = 'Unggah Gambar untuk Item Ini';
      camBtn.innerHTML = `
        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
          <path d="M23 19a2 2 0 0 1-2 2H3a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h4l2-3h6l2 3h4a2 2 0 0 1 2 2z"></path>
          <circle cx="12" cy="13" r="4"></circle>
        </svg>`;
      wrap.appendChild(camBtn);

      const statusEl = document.createElement('div');
      statusEl.style.cssText = 'font-size:0.72rem; color:var(--muted); margin-top:3px;';
      wrap.insertAdjacentElement('afterend', statusEl);

      const previewWrap = document.createElement('div');
      previewWrap.className = 'opt-form-preview-box';
      previewWrap.style.display = 'none';
      previewWrap.innerHTML = `
        <div style="display:flex; align-items:center; gap:8px; min-width:0;">
          <img class="opt-form-preview-thumb" src="" alt="Pratinjau Gambar Item" />
          <div style="min-width:0;">
            <div style="font-size:0.74rem; font-weight:700; color:var(--text);">Gambar Terlampir</div>
            <div style="font-size:0.69rem; color:var(--success);">Siap disimpan</div>
          </div>
        </div>
        <button type="button" class="btn btn-danger btn-sm" style="padding:4px 8px; font-size:0.71rem;">Hapus Gambar</button>`;
      statusEl.insertAdjacentElement('afterend', previewWrap);

      const thumbImg = previewWrap.querySelector('.opt-form-preview-thumb');
      const btnHapus = previewWrap.querySelector('button');
      let uploading = false;

      const refreshPreview = () => {
        const rawUrl = String(hiddenUrlInp.value || '').trim();
        if (!rawUrl) {
          previewWrap.style.display = 'none';
          thumbImg.removeAttribute('src');
          return;
        }
        thumbImg.src = konversiUrlPreviewGambar(rawUrl);
        previewWrap.style.display = 'flex';
      };

      const setUploading = (state, msg) => {
        uploading = Boolean(state);
        camBtn.disabled = uploading;
        camBtn.classList.toggle('is-uploading', uploading);
        if (msg !== undefined) statusEl.textContent = msg;
        syncTombolSimpanSoalState();
      };

      const setRawValue = (rawCombined) => {
        const parsed = parseKontenOpsi(rawCombined || '');
        inputEl.value = parsed.teks;
        hiddenUrlInp.value = parsed.rawGambarUrl || parsed.gambarUrl;
        statusEl.textContent = '';
        refreshPreview();
      };

      const getCombinedValue = () => {
        return gabungKontenOpsi(inputEl.value, hiddenUrlInp.value);
      };

      const clearImage = () => {
        hiddenUrlInp.value = '';
        fileInp.value = '';
        statusEl.textContent = '';
        refreshPreview();
      };

      thumbImg.addEventListener('click', () => {
        if (thumbImg.src) bukaZoomGambarOpsi(thumbImg.src, 'Pratinjau Gambar Item');
      });

      btnHapus.addEventListener('click', () => {
        clearImage();
      });

      camBtn.addEventListener('click', () => {
        if (uploading) return;
        fileInp.value = '';
        fileInp.click();
      });

      inputEl.addEventListener('input', () => {
        const val = String(inputEl.value || '');
        if (/\[IMG:\s*([^\]]+?)\s*\]/i.test(val)) {
          const parsed = parseKontenOpsi(val);
          inputEl.value = parsed.teks;
          hiddenUrlInp.value = parsed.rawGambarUrl || parsed.gambarUrl;
          refreshPreview();
        }
      });

      fileInp.addEventListener('change', async (event) => {
        const file = event && event.target && event.target.files && event.target.files[0];
        if (!file) return;

        if (!file.type || !file.type.startsWith('image/')) {
          bukaDialogCbt({
            type: 'error',
            title: 'Format Berkas Tidak Valid',
            message: 'Silakan pilih file gambar (JPG, PNG, atau WebP).',
            confirmText: 'Tutup'
          });
          fileInp.value = '';
          return;
        }

        if (typeof google === 'undefined' || !google.script) {
          bukaDialogCbt({
            type: 'error',
            title: 'Server Tidak Terhubung',
            message: 'Unggah gambar otomatis hanya berjalan di Web App Google Apps Script.',
            confirmText: 'Tutup'
          });
          return;
        }

        setUploading(true, 'Mengompres & mengunggah gambar...');
        try {
          const compressed = await kompresGambarSoalCanvas(file, 600, 0.8);
          google.script.run
            .withSuccessHandler(res => {
              setUploading(false, '');
              fileInp.value = '';
              if (res && res.success && res.url) {
                hiddenUrlInp.value = res.url;
                refreshPreview();
              } else {
                const friendlyMsg = formatPesanErrorUploadDrive(res && res.message);
                statusEl.textContent = 'Gagal unggah: ' + friendlyMsg;
                bukaDialogCbt({
                  type: 'error',
                  title: 'Gagal Mengunggah Gambar',
                  message: friendlyMsg,
                  confirmText: 'Tutup'
                });
              }
            })
            .withFailureHandler(err => {
              const friendlyMsg = formatPesanErrorUploadDrive(err);
              setUploading(false, 'Gagal unggah: ' + friendlyMsg);
              fileInp.value = '';
              bukaDialogCbt({
                type: 'error',
                title: 'Gagal Mengunggah Gambar',
                message: friendlyMsg,
                confirmText: 'Tutup'
              });
            })
            .uploadGambarSoal(compressed.base64Data, 'item_' + compressed.fileName, compressed.mimeType);
        } catch (errCompress) {
          const friendlyMsg = formatPesanErrorUploadDrive(errCompress);
          setUploading(false, '');
          bukaDialogCbt({
            type: 'error',
            title: 'Gagal Memproses Gambar',
            message: friendlyMsg,
            confirmText: 'Tutup'
          });
        }
      });

      inputEl._imgWidget = {
        setRawValue,
        getCombinedValue,
        clearImage,
        isUploading: () => uploading
      };
    }

    function ambilNilaiOpsiDariFormSaatIni() {
      const result = { A: '', B: '', C: '', D: '', E: '' };
      const container = document.getElementById('fSoalOpsiDynamicContainer');
      if (!container) return result;
      const prevMode = container.getAttribute('data-render-mode') || '';

      HURUF_OPSI_LIST.forEach(huruf => {
        if (prevMode === 'JODOH') {
          const leftInp = document.getElementById('fSoalJodohKiri' + huruf);
          const rightInp = document.getElementById('fSoalJodohKanan' + huruf);
          const leftVal = leftInp && leftInp._imgWidget ? leftInp._imgWidget.getCombinedValue() : (leftInp ? leftInp.value.trim() : '');
          const rightVal = rightInp && rightInp._imgWidget ? rightInp._imgWidget.getCombinedValue() : (rightInp ? rightInp.value.trim() : '');
          result[huruf] = (leftVal || rightVal) ? (leftVal + '==' + rightVal) : '';
        } else {
          const inp = document.getElementById('fSoalOpsi' + huruf);
          result[huruf] = inp && inp._imgWidget ? inp._imgWidget.getCombinedValue() : (inp ? inp.value.trim() : '');
        }
      });
      return result;
    }

    function renderFormOpsiInputsByJenis(jenis, existingMap) {
      const container = document.getElementById('fSoalOpsiDynamicContainer');
      if (!container) return;

      const jenisUpper = String(jenis || 'PG').toUpperCase();
      const dataMap = existingMap || ambilNilaiOpsiDariFormSaatIni();
      container.setAttribute('data-render-mode', jenisUpper);

      if (jenisUpper === 'ISIAN' || jenisUpper === 'URAIAN') {
        container.innerHTML = '';
        syncTombolSimpanSoalState();
        return;
      }

      if (jenisUpper === 'JODOH') {
        container.innerHTML = HURUF_OPSI_LIST.map((huruf, idx) => `
          <div class="jodoh-form-pair-card">
            <div class="jodoh-form-pair-title">Pasangan Menjodohkan ${idx + 1} (${idx === 4 ? 'Opsional' : 'Baris ' + (idx + 1)})</div>
            <div class="grid-2">
              <div class="form-group" style="margin-bottom:0;">
                <label for="fSoalJodohKiri${huruf}">Kolom Kiri / Premis ${idx + 1}</label>
                <input type="text" id="fSoalJodohKiri${huruf}" class="form-control" placeholder="Teks premis dan/atau unggah gambar →" />
              </div>
              <div class="form-group" style="margin-bottom:0;">
                <label for="fSoalJodohKanan${huruf}">Kolom Kanan / Pasangan ${idx + 1}</label>
                <input type="text" id="fSoalJodohKanan${huruf}" class="form-control" placeholder="Teks pasangan dan/atau unggah gambar →" />
              </div>
            </div>
          </div>
        `).join('');

        HURUF_OPSI_LIST.forEach(huruf => {
          const leftInp = document.getElementById('fSoalJodohKiri' + huruf);
          const rightInp = document.getElementById('fSoalJodohKanan' + huruf);
          pasangWidgetGambarOpsi(leftInp);
          pasangWidgetGambarOpsi(rightInp);

          const rawPair = String(dataMap[huruf] || '');
          if (rawPair.includes('==')) {
            const parts = rawPair.split('==');
            leftInp._imgWidget.setRawValue(parts[0]);
            rightInp._imgWidget.setRawValue(parts.slice(1).join('=='));
          } else {
            leftInp._imgWidget.setRawValue(rawPair);
            rightInp._imgWidget.setRawValue('');
          }
        });
      } else {
        const isBS = jenisUpper === 'BS';
        const isPgMcma = jenisUpper === 'PG' || jenisUpper === 'MCMA';

        container.innerHTML = '<div class="grid-2">' + HURUF_OPSI_LIST.map((huruf, idx) => {
          const labelText = isBS
            ? `Pernyataan ${idx + 1}${idx === 4 ? ' (Opsional)' : ''}`
            : (isPgMcma
              ? `Opsi ${huruf}${huruf === 'E' ? ' (Opsional)' : ''}`
              : `Opsi ${huruf} / Item ${idx + 1}${idx === 4 ? ' (Opsional)' : ''}`);
          const placeholderText = isBS
            ? 'Teks pernyataan dan/atau unggah gambar →'
            : 'Teks pilihan dan/atau unggah gambar →';
          return `
            <div class="form-group">
              <label for="fSoalOpsi${huruf}">${labelText}</label>
              <input type="text" id="fSoalOpsi${huruf}" class="form-control" placeholder="${placeholderText}" />
            </div>`;
        }).join('') + '</div>';

        HURUF_OPSI_LIST.forEach(huruf => {
          const inp = document.getElementById('fSoalOpsi' + huruf);
          pasangWidgetGambarOpsi(inp);
          inp._imgWidget.setRawValue(dataMap[huruf] || '');
        });
      }

      syncTombolSimpanSoalState();
    }

    function updateHintJenisSoal(preserveExistingMap) {
      const jenis = document.getElementById('fSoalJenis').value;
      const hintEl = document.getElementById('fSoalHintJenis');
      const hints = {
        PG: 'PG: Isi Opsi A sampai D/E (teks dan/atau ikon kamera untuk gambar opsi). Kunci Jawaban diisi 1 huruf (contoh: B).',
        MCMA: 'MCMA: Isi Opsi A sampai D/E (teks dan/atau ikon kamera untuk gambar opsi). Kunci Jawaban dipisah koma (contoh: A,C,D).',
        BS: 'BS: Isi Pernyataan 1 s.d. 5 (teks dan/atau ikon kamera untuk gambar pernyataan). Kunci Jawaban dipisah koma B/S (contoh: B,S,B,S).',
        JODOH: 'JODOH: Isi Kolom Kiri (Premis 1–5) & Kolom Kanan (Pasangan 1–5), masing-masing mendukung teks dan/atau gambar.',
        ISIAN: 'ISIAN: Tidak memerlukan opsi pilihan. Isi Kunci Jawaban sebagai acuan koreksi kontekstual Gemini AI.',
        URAIAN: 'URAIAN: Tidak memerlukan opsi pilihan. Isi Kunci Jawaban dan/atau acuan rubrik penilaian untuk koreksi kontekstual Gemini AI.'
      };
      hintEl.textContent = hints[jenis] || 'Isi item/opsi 1 s.d. 5 (mendukung teks dan/atau gambar).';
      renderFormOpsiInputsByJenis(jenis, preserveExistingMap);
    }

    function resetSemuaInputGambarOpsi() {
      renderFormOpsiInputsByJenis(
        document.getElementById('fSoalJenis') ? document.getElementById('fSoalJenis').value : 'PG',
        { A: '', B: '', C: '', D: '', E: '' }
      );
    }

    function bukaModalTambahSoal() {
      const mapel = proctorState.selectedMapel || '';
      const existing = proctorState.data.soalList.filter(s => s.mapel === mapel);
      const nextNo = existing.length > 0 ? Math.max(...existing.map(x => x.no)) + 1 : 1;

      document.getElementById('modalSoalTitle').textContent = 'Tambah Butir Soal Baru';
      document.getElementById('fSoalRowIndex').value = '0';
      document.getElementById('fSoalMapel').value = mapel;
      document.getElementById('fSoalAgenda').value = existing[0] ? existing[0].agenda : 'Asesmen Sumatif';
      document.getElementById('fSoalNo').value = nextNo;
      document.getElementById('fSoalJenis').value = 'PG';
      document.getElementById('fSoalStimulus').value = '';
      document.getElementById('fSoalPertanyaan').value = '';
      document.getElementById('fSoalGambar').value = '';
      document.getElementById('fSoalKunci').value = '';
      document.getElementById('fSoalSkor').value = '2';
      document.getElementById('fSoalKataKunci').value = '';
      setUiUploadGambarSoal(false, '');
      setErrorUploadGambarSoal('');
      refreshPreviewGambarSoal();
      updateHintJenisSoal({ A: '', B: '', C: '', D: '', E: '' });
      document.getElementById('modalFormSoal').classList.add('open');
    }

    function bukaModalEditSoal(rowIndex) {
      const s = proctorState.data.soalList.find(x => x.rowIndex === rowIndex);
      if (!s) return;
      document.getElementById('modalSoalTitle').textContent = 'Ubah Butir Soal No. ' + s.no;
      document.getElementById('fSoalRowIndex').value = s.rowIndex;
      document.getElementById('fSoalMapel').value = s.mapel;
      document.getElementById('fSoalAgenda').value = s.agenda;
      document.getElementById('fSoalNo').value = s.no;
      document.getElementById('fSoalJenis').value = s.jenis;
      document.getElementById('fSoalStimulus').value = s.stimulus;
      document.getElementById('fSoalPertanyaan').value = s.pertanyaan;
      document.getElementById('fSoalGambar').value = s.linkGambar || '';
      document.getElementById('fSoalKunci').value = s.kunci;
      document.getElementById('fSoalSkor').value = s.skorMaks;
      document.getElementById('fSoalKataKunci').value = s.kataKunciUraian;
      setUiUploadGambarSoal(false, '');
      setErrorUploadGambarSoal('');
      refreshPreviewGambarSoal();
      updateHintJenisSoal({
        A: s.opsiA || '',
        B: s.opsiB || '',
        C: s.opsiC || '',
        D: s.opsiD || '',
        E: s.opsiE || ''
      });
      document.getElementById('modalFormSoal').classList.add('open');
    }

    function tutupModalFormSoal() {
      setUiUploadGambarSoal(false, '');
      setErrorUploadGambarSoal('');
      resetSemuaInputGambarOpsi();
      document.getElementById('modalFormSoal').classList.remove('open');
    }

    function handleSimpanSoal(e) {
      e.preventDefault();
      if (isUploadingGambarSoal || isAnyOpsiUploading()) return;
      const btn = document.getElementById('btnSaveSoal');
      btn.disabled = true;
      btn.textContent = 'Menyimpan...';

      const jenisVal = document.getElementById('fSoalJenis').value;
      const isTextOnlyType = jenisVal === 'ISIAN' || jenisVal === 'URAIAN';
      const opsiMap = isTextOnlyType
        ? { A: '', B: '', C: '', D: '', E: '' }
        : ambilNilaiOpsiDariFormSaatIni();

      const payload = {
        rowIndex: Number(document.getElementById('fSoalRowIndex').value || 0),
        mapel: document.getElementById('fSoalMapel').value,
        agenda: document.getElementById('fSoalAgenda').value,
        no: Number(document.getElementById('fSoalNo').value),
        jenis: jenisVal,
        stimulus: document.getElementById('fSoalStimulus').value,
        pertanyaan: document.getElementById('fSoalPertanyaan').value,
        opsiA: opsiMap.A,
        opsiB: opsiMap.B,
        opsiC: opsiMap.C,
        opsiD: opsiMap.D,
        opsiE: opsiMap.E,
        linkGambar: document.getElementById('fSoalGambar').value,
        kunci: document.getElementById('fSoalKunci').value,
        skorMaks: Number(document.getElementById('fSoalSkor').value),
        kataKunciUraian: document.getElementById('fSoalKataKunci').value
      };

      google.script.run
        .withSuccessHandler(res => {
          btn.disabled = false;
          btn.textContent = 'Simpan Butir Soal';
          tutupModalFormSoal();
          if (res && res.success) {
            proctorState.selectedMapel = payload.mapel;
            muatDataProktor(true);
          } else {
            bukaDialogCbt({ type: 'error', title: 'Gagal Menyimpan', message: (res && res.message) || 'Terjadi kesalahan.', confirmText: 'Tutup' });
          }
        })
        .saveButirSoal(payload);
    }

    function hapusSoalKonfirmasi(rowIndex, noSoal) {
      bukaDialogCbt({
        type: 'warning',
        title: 'Hapus Soal No. ' + noSoal + '?',
        message: 'Butir soal ini akan dihapus permanen dari sheet Bank_Soal.',
        cancelText: 'Batal',
        confirmText: 'Ya, Hapus',
        onConfirm: () => {
          google.script.run
            .withSuccessHandler(() => muatDataProktor(true))
            .deleteButirSoal(rowIndex);
        }
      });
    }

    function bukaModalBatchSoal() {
      document.getElementById('txtBatchSoalInput').value = '';
      document.getElementById('batchPreviewContainer').innerHTML = '';
      proctorState.parsedBatch = [];
      document.getElementById('modalBatchSoal').classList.add('open');
    }

    function tutupModalBatchSoal() {
      document.getElementById('modalBatchSoal').classList.remove('open');
    }

    function isiContohBatchSoal() {
      const mapel = proctorState.selectedMapel || 'IPAS';
      const sample = [
        `${mapel} | Asesmen Sumatif | 1 | PG | | Bagian tumbuhan yang berfungsi menyerap air dan mineral dari tanah adalah... | Batang | Daun | Akar | Bunga | | C | 2 | | `,
        `${mapel} | Asesmen Sumatif | 2 | BS | Perhatikan pernyataan tentang wujud benda! | Tentukan Benar atau Salah pernyataan berikut: | Air mendidih pada suhu 100 derajat Celcius | Es batu adalah benda gas | | | | B,S | 2 | | `,
        `${mapel} | Asesmen Sumatif | 3 | ISIAN | | Perubahan wujud benda dari cair menjadi gas disebut... | | | | | | menguap;penguapan | 2 | | `
      ].join('\n');
      document.getElementById('txtBatchSoalInput').value = sample;
      pratinjauBatchSoal();
    }

    function pratinjauBatchSoal() {
      const raw = document.getElementById('txtBatchSoalInput').value.trim();
      const box = document.getElementById('batchPreviewContainer');
      if (!raw) {
        box.innerHTML = '<div style="color:var(--danger); font-size:0.84rem;">Teks input masih kosong.</div>';
        proctorState.parsedBatch = [];
        return;
      }

      const lines = raw.split(/\r?\n/).filter(l => l.trim() !== '');
      const parsed = [];
      lines.forEach(line => {
        const cols = line.includes('\t') ? line.split('\t') : line.split('|');
        if (cols.length >= 6) {
          parsed.push({
            mapel: (cols[0] || proctorState.selectedMapel || 'Umum').trim(),
            agenda: (cols[1] || 'Asesmen Sumatif').trim(),
            no: Number((cols[2] || (parsed.length + 1)).trim()) || (parsed.length + 1),
            jenis: (cols[3] || 'PG').trim().toUpperCase(),
            stimulus: (cols[4] || '').trim(),
            pertanyaan: (cols[5] || '').trim(),
            opsiA: (cols[6] || '').trim(),
            opsiB: (cols[7] || '').trim(),
            opsiC: (cols[8] || '').trim(),
            opsiD: (cols[9] || '').trim(),
            opsiE: (cols[10] || '').trim(),
            kunci: (cols[11] || '').trim(),
            skorMaks: Number((cols[12] || '2').trim()) || 2,
            kataKunciUraian: (cols[13] || '').trim(),
            linkGambar: (cols[14] || '').trim()
          });
        }
      });

      proctorState.parsedBatch = parsed;
      box.innerHTML = `<div class="badge badge-online">✓ Terdeteksi ${parsed.length} butir soal siap diunggah ke Bank_Soal.</div>`;
    }

    function prosesUnggahBatchSoal() {
      if (!proctorState.parsedBatch || proctorState.parsedBatch.length === 0) {
        pratinjauBatchSoal();
      }
      if (proctorState.parsedBatch.length === 0) return;

      const btn = document.getElementById('btnSubmitBatchSoal');
      btn.disabled = true;
      btn.textContent = 'Mengunggah...';

      google.script.run
        .withSuccessHandler(res => {
          btn.disabled = false;
          btn.textContent = 'Unggah ke Bank Soal';
          tutupModalBatchSoal();
          if (res && res.success) {
            proctorState.selectedMapel = proctorState.parsedBatch[0].mapel;
            muatDataProktor(true);
          } else {
            bukaDialogCbt({ type: 'error', title: 'Gagal Unggah Batch', message: (res && res.message) || 'Terjadi kesalahan.', confirmText: 'Tutup' });
          }
        })
        .batchUploadSoal(proctorState.parsedBatch);
    }

    // =========================================================
    // AUDIT KUNCI JAWABAN & HASIL OCR DENGAN AI (BATCH 5 SOAL)
    // =========================================================
    let auditSoalState = {
      isRunning: false,
      cancelRequested: false,
      mapel: '',
      totalSoal: 0,
      processedCount: 0,
      currentLabel: '',
      filterStatus: 'SEMUA',
      results: [],
      resultsByRow: {},
      errorMessage: ''
    };

    function bukaModalAuditSoalAI() {
      const modal = document.getElementById('modalAuditSoalAI');
      if (modal) modal.classList.add('open');
      renderModalAuditSoalAI();
    }

    function tutupModalAuditSoalAI() {
      if (auditSoalState.isRunning) {
        auditSoalState.cancelRequested = true;
        auditSoalState.isRunning = false;
      }
      const modal = document.getElementById('modalAuditSoalAI');
      if (modal) modal.classList.remove('open');
      if (proctorState.activeTab === 'soal') {
        renderTabSoal();
      }
    }

    function hentikanAuditSoalAI() {
      auditSoalState.cancelRequested = true;
      auditSoalState.isRunning = false;
      auditSoalState.currentLabel = 'Proses audit dihentikan oleh guru.';
      renderModalAuditSoalAI();
    }

    function setFilterAuditSoal(statusFilter) {
      auditSoalState.filterStatus = statusFilter || 'SEMUA';
      renderModalAuditSoalAI();
    }

    function mulaiAuditSemuaSoalAI() {
      if (!proctorState.data || !Array.isArray(proctorState.data.soalList)) return;
      const mapel = proctorState.selectedMapel;
      const soalMapel = proctorState.data.soalList
        .filter(s => s.mapel === mapel)
        .sort((a, b) => a.no - b.no);

      if (soalMapel.length === 0) {
        bukaDialogCbt({
          type: 'warning',
          title: 'Belum Ada Soal',
          message: 'Tidak ada butir soal pada mata pelajaran ' + (mapel || '-') + ' untuk diaudit.',
          confirmText: 'Tutup'
        });
        return;
      }

      jalankanAntreanAuditBatchAI(soalMapel, mapel);
    }

    function mulaiAuditSatuSoalAI(rowIndex) {
      if (!proctorState.data || !Array.isArray(proctorState.data.soalList)) return;
      const item = proctorState.data.soalList.find(s => s.rowIndex === rowIndex);
      if (!item) return;
      jalankanAntreanAuditBatchAI([item], item.mapel || proctorState.selectedMapel);
    }

    function jalankanAntreanAuditBatchAI(targetSoalList, mapelName) {
      if (auditSoalState.isRunning) return;

      if (typeof google === 'undefined' || !google.script) {
        bukaDialogCbt({
          type: 'error',
          title: 'Server Tidak Terhubung',
          message: 'Fitur audit soal Gemini AI hanya dapat dijalankan pada Web App Google Apps Script.',
          confirmText: 'Tutup'
        });
        return;
      }

      const isSingleItem = targetSoalList.length === 1;
      const existingResults = isSingleItem
        ? auditSoalState.results.filter(r => r.rowIndex !== targetSoalList[0].rowIndex)
        : [];
      const existingByRow = isSingleItem ? Object.assign({}, auditSoalState.resultsByRow) : {};

      auditSoalState = {
        isRunning: true,
        cancelRequested: false,
        mapel: mapelName || '',
        totalSoal: targetSoalList.length,
        processedCount: 0,
        currentLabel: 'Menyiapkan pengiriman kloter pertama...',
        filterStatus: 'SEMUA',
        results: existingResults,
        resultsByRow: existingByRow,
        errorMessage: ''
      };

      bukaModalAuditSoalAI();

      const BATCH_SIZE = 5;
      const batches = [];
      for (let i = 0; i < targetSoalList.length; i += BATCH_SIZE) {
        batches.push(targetSoalList.slice(i, i + BATCH_SIZE));
      }

      let batchIdx = 0;

      const prosesKloterBerikutnya = () => {
        if (auditSoalState.cancelRequested) {
          auditSoalState.isRunning = false;
          renderModalAuditSoalAI();
          return;
        }

        if (batchIdx >= batches.length) {
          auditSoalState.isRunning = false;
          auditSoalState.currentLabel = 'Audit selesai (' + auditSoalState.processedCount + ' dari ' + auditSoalState.totalSoal + ' soal diperiksa).';
          renderModalAuditSoalAI();
          return;
        }

        const currentBatch = batches[batchIdx];
        const noAwal = currentBatch[0].no;
        const noAkhir = currentBatch[currentBatch.length - 1].no;
        const urutanAwal = (batchIdx * BATCH_SIZE) + 1;
        const urutanAkhir = urutanAwal + currentBatch.length - 1;

        auditSoalState.currentLabel = currentBatch.length === 1
          ? ('Menganalisis soal ke-' + urutanAwal + ' (No. ' + noAwal + ') dari ' + auditSoalState.totalSoal + ' soal...')
          : ('Menganalisis soal ' + urutanAwal + '–' + urutanAkhir + ' (No. ' + noAwal + '–' + noAkhir + ') dari ' + auditSoalState.totalSoal + ' soal...');
        renderModalAuditSoalAI();

        const payloadBatch = currentBatch.map(s => ({
          noSoal: String(s.no),
          jenis: s.jenis,
          stimulus: s.stimulus || '',
          pertanyaan: s.pertanyaan || '',
          opsiA: s.opsiA || '',
          opsiB: s.opsiB || '',
          opsiC: s.opsiC || '',
          opsiD: s.opsiD || '',
          opsiE: s.opsiE || '',
          kunci: s.kunci || '',
          kataKunciUraian: s.kataKunciUraian || '',
          linkGambar: s.linkGambar || s.gambarUrl || ''
        }));

        google.script.run
          .withSuccessHandler(res => {
            if (auditSoalState.cancelRequested) {
              auditSoalState.isRunning = false;
              renderModalAuditSoalAI();
              return;
            }

            if (!res || !res.success) {
              auditSoalState.isRunning = false;
              auditSoalState.errorMessage = (res && res.message) || 'Terjadi kesalahan saat mengaudit soal dengan Gemini AI.';
              renderModalAuditSoalAI();
              return;
            }

            const resArr = Array.isArray(res.hasil) ? res.hasil : [];
            const resByNo = {};
            resArr.forEach(item => {
              resByNo[String(item.noSoal || '').trim()] = item;
            });

            currentBatch.forEach((s, idx) => {
              const aiItem = resByNo[String(s.no)] || resArr[idx] || {};
              const record = {
                rowIndex: s.rowIndex,
                no: s.no,
                jenis: s.jenis,
                pertanyaan: s.pertanyaan || '',
                kunciTersimpan: s.kunci || s.kataKunciUraian || '-',
                hasGambar: Boolean(s.linkGambar || s.gambarUrl),
                status: String(aiItem.status || 'PERLU_CEK').toUpperCase() === 'VALID' ? 'VALID' : 'PERLU_CEK',
                kunciSaran: String(aiItem.kunciSaran || s.kunci || s.kataKunciUraian || '-').trim(),
                catatanAudit: String(aiItem.catatanAudit || 'Tidak ada catatan.').trim()
              };

              auditSoalState.resultsByRow[s.rowIndex] = record;
              const existIdx = auditSoalState.results.findIndex(x => x.rowIndex === s.rowIndex);
              if (existIdx >= 0) auditSoalState.results[existIdx] = record;
              else auditSoalState.results.push(record);
            });

            auditSoalState.results.sort((a, b) => Number(a.no) - Number(b.no));
            auditSoalState.processedCount += currentBatch.length;
            batchIdx++;
            prosesKloterBerikutnya();
          })
          .withFailureHandler(err => {
            auditSoalState.isRunning = false;
            auditSoalState.errorMessage = 'Gangguan koneksi server: ' + err.message;
            renderModalAuditSoalAI();
          })
          .auditKunciSoalAI(payloadBatch);
      };

      prosesKloterBerikutnya();
    }

    function renderModalAuditSoalAI() {
      const subEl = document.getElementById('auditModalSubtitle');
      const progWrap = document.getElementById('auditProgressWrap');
      const progLabel = document.getElementById('auditProgressLabel');
      const progPct = document.getElementById('auditProgressPct');
      const progBar = document.getElementById('auditProgressBar');
      const btnStop = document.getElementById('btnStopAuditAI');
      const statsEl = document.getElementById('auditStatsBadges');
      const listEl = document.getElementById('auditResultsContainer');

      if (!listEl) return;

      if (subEl) {
        subEl.textContent = 'Mata Pelajaran: ' + (auditSoalState.mapel || '-') +
          ' • Batch otomatis 5 soal/kloter (Cek Kunci, Redaksi OCR & Gambar Drive)';
      }

      const pct = auditSoalState.totalSoal > 0
        ? Math.min(100, Math.round((auditSoalState.processedCount / auditSoalState.totalSoal) * 100))
        : 0;

      if (progWrap) {
        progWrap.style.display = (auditSoalState.isRunning || auditSoalState.processedCount > 0) ? 'block' : 'none';
      }
      if (progLabel) progLabel.textContent = auditSoalState.currentLabel || 'Menyiapkan audit...';
      if (progPct) progPct.textContent = pct + '%';
      if (progBar) progBar.style.width = pct + '%';
      if (btnStop) btnStop.style.display = auditSoalState.isRunning ? 'inline-flex' : 'none';

      const allResults = auditSoalState.results || [];
      const countValid = allResults.filter(r => r.status === 'VALID').length;
      const countPerluCek = allResults.filter(r => r.status !== 'VALID').length;

      if (statsEl) {
        statsEl.innerHTML = `
          <span class="badge badge-info">Diperiksa: ${allResults.length} / ${auditSoalState.totalSoal}</span>
          <span class="badge badge-online">🟢 Sesuai / Valid: ${countValid}</span>
          <span class="badge badge-abk">🟠 Perlu Ditinjau: ${countPerluCek}</span>
        `;
      }

      const fStatus = auditSoalState.filterStatus || 'SEMUA';
      ['Semua', 'PerluCek', 'Valid'].forEach(key => {
        const btn = document.getElementById('btnFilterAudit' + key);
        if (!btn) return;
        const active = (key === 'Semua' && fStatus === 'SEMUA') ||
          (key === 'PerluCek' && fStatus === 'PERLU_CEK') ||
          (key === 'Valid' && fStatus === 'VALID');
        btn.style.background = active ? '#e0f2fe' : '';
        btn.style.borderColor = active ? '#0284c7' : '';
        btn.style.fontWeight = active ? '800' : '600';
      });

      let htmlChunks = [];

      if (auditSoalState.errorMessage) {
        htmlChunks.push(`
          <div style="background:#fef2f2; border:1px solid #fecaca; color:#991b1b; border-radius:10px; padding:12px 14px; font-size:0.86rem;">
            <strong>⚠️ Proses Audit Berhenti:</strong> ${escapeHtml(auditSoalState.errorMessage)}
          </div>`);
      }

      const filtered = allResults.filter(item => {
        if (fStatus === 'VALID') return item.status === 'VALID';
        if (fStatus === 'PERLU_CEK') return item.status !== 'VALID';
        return true;
      });

      if (filtered.length === 0 && !auditSoalState.errorMessage) {
        htmlChunks.push(`
          <div style="text-align:center; padding:28px 16px; color:var(--muted); font-size:0.88rem;">
            ${auditSoalState.isRunning
              ? '⏳ Sedang menunggu hasil analisis kloter pertama dari Gemini AI...'
              : 'Tidak ada butir soal pada kategori filter ini.'}
          </div>`);
      } else {
        filtered.forEach(item => {
          const isValid = item.status === 'VALID';
          const cardBg = isValid ? '#f0fdf4' : '#fffbeb';
          const cardBorder = isValid ? '#86efac' : '#fcd34d';
          const statusBadge = isValid
            ? '<span class="badge badge-online">🟢 Sesuai / Valid</span>'
            : '<span class="badge badge-abk">🟠 Perlu Ditinjau</span>';

          const ringkasanTeks = item.pertanyaan.slice(0, 140) + (item.pertanyaan.length > 140 ? '...' : '');

          htmlChunks.push(`
            <div style="background:${cardBg}; border:1.5px solid ${cardBorder}; border-radius:11px; padding:12px 14px;">
              <div style="display:flex; flex-wrap:wrap; justify-content:space-between; align-items:center; gap:8px; margin-bottom:6px;">
                <div style="display:flex; align-items:center; gap:6px; flex-wrap:wrap;">
                  <span class="soal-no-badge" style="font-size:0.8rem; padding:3px 9px;">Soal No. ${item.no}</span>
                  <span class="soal-type-tag">${escapeHtml(item.jenis)}</span>
                  ${item.hasGambar ? '<span class="badge badge-info" style="font-size:0.72rem;">🖼️ Ada Gambar</span>' : ''}
                  ${statusBadge}
                </div>
                <div style="display:flex; gap:6px; flex-wrap:wrap;">
                  <button type="button" class="btn btn-outline btn-sm" style="padding:4px 9px; font-size:0.78rem;" onclick="mulaiAuditSatuSoalAI(${item.rowIndex})" ${auditSoalState.isRunning ? 'disabled' : ''}>🔄 Cek Ulang</button>
                  <button type="button" class="btn btn-primary btn-sm" style="padding:4px 10px; font-size:0.78rem;" onclick="editSoalDariHasilAudit(${item.rowIndex})">✎ Edit Soal Ini</button>
                </div>
              </div>

              <div style="font-size:0.85rem; color:#1e293b; font-weight:600; margin-bottom:6px;">
                ${escapeHtml(ringkasanTeks || '(Teks pertanyaan kosong)')}
              </div>

              <div style="display:flex; flex-wrap:wrap; gap:14px; font-size:0.82rem; margin-bottom:6px; background:rgba(255,255,255,0.75); padding:6px 10px; border-radius:7px;">
                <div><strong>Kunci Tersimpan:</strong> <code>${escapeHtml(item.kunciTersimpan)}</code></div>
                <div><strong>Saran Kunci AI:</strong> <code style="color:${isValid ? '#166534' : '#b45309'}; font-weight:800;">${escapeHtml(item.kunciSaran)}</code></div>
              </div>

              <div style="font-size:0.84rem; color:#334155; line-height:1.45;">
                <strong>Catatan Temuan AI:</strong> ${escapeHtml(item.catatanAudit)}
              </div>
            </div>`);
        });
      }

      listEl.innerHTML = htmlChunks.join('');
    }

    function editSoalDariHasilAudit(rowIndex) {
      const modal = document.getElementById('modalAuditSoalAI');
      if (modal) modal.classList.remove('open');
      bukaModalEditSoal(rowIndex);
    }

    // =========================================================
    // TAB 3: LEMBAR JAWAB MURID (LJM) & EKSPOR PDF (DENGAN / TANPA KUNCI)
    // =========================================================
    function bukaLjmMurid(noAbsen) {
      proctorState.selectedLjmAbsen = noAbsen;
      switchProctorTab('ljm');
    }

    function renderTabLjm() {
      const d = proctorState.data;
      const mapel = proctorState.selectedMapel;
      const hasilSelesaiAll = d.hasilList.filter(h => h.mapel === mapel && h.status !== 'DRAFT_AKTIF');
      const hasilSelesai = filterHasilBySesiProktor(hasilSelesaiAll);

      const getLjmItemKey = (item) => {
        if (item && item.rowIndex !== undefined && item.rowIndex !== null && String(item.rowIndex).trim() !== '') {
          return String(item.rowIndex).trim();
        }
        return String((item && item.noAbsen) || '').trim() + '__' + String((item && item.sesiKode) || 0);
      };

      let selectedHasil = null;
      if (hasilSelesai.length > 0) {
        const curKey = String(proctorState.selectedLjmAbsen || '').trim();
        selectedHasil = hasilSelesai.find(h => getLjmItemKey(h) === curKey) ||
          hasilSelesai.find(h => String(h.noAbsen || '').trim() === curKey) ||
          hasilSelesai[0];
        proctorState.selectedLjmAbsen = getLjmItemKey(selectedHasil);
      } else {
        proctorState.selectedLjmAbsen = '';
      }

      const activeLjmKey = selectedHasil ? getLjmItemKey(selectedHasil) : '';
      const optsMurid = hasilSelesai.map(h => {
        const itemKey = getLjmItemKey(h);
        const sesiTxt = String(h.sesiUjian || 'Ujian Utama').trim();
        return `<option value="${escapeHtml(itemKey)}" ${itemKey === activeLjmKey ? 'selected' : ''}>${escapeHtml(h.noAbsen)} - ${escapeHtml(h.namaMurid)} (Nilai: ${h.nilaiAkhir}) — [${escapeHtml(sesiTxt)}]</option>`;
      }).join('');
      const soalMapel = d.soalList.filter(s => s.mapel === mapel).sort((a, b) => a.no - b.no);

      let ljmDocHtml = '<div style="text-align:center; padding:24px; color:var(--muted);">Belum ada murid yang menyelesaikan asesmen pada mata pelajaran ini.</div>';

      if (selectedHasil) {
        const showScoreAndNotes = Boolean(proctorState.showLjmScoreAndNotes);
        const showKey = Boolean(proctorState.showLjmKey);
        const aiNotesMap = selectedHasil.aiNotes || {};
        const guruNotesMap = selectedHasil.guruNotes || {};

        const itemsHtml = soalMapel.map((s, idx) => {
          const jwbMurid = selectedHasil.jawabanArr[idx] || '-';
          const skorButir = selectedHasil.skorButirArr[idx] !== '' ? selectedHasil.skorButirArr[idx] : 0;
          const isFull = Number(skorButir) >= Number(s.skorMaks) && s.skorMaks > 0;
          const badgeStatus = showScoreAndNotes
            ? `<span class="badge ${isFull ? 'badge-online' : 'badge-abk'}">Skor: ${skorButir} / ${s.skorMaks}</span>`
            : '';

          const renderSegmenPipeLjm = (rawText, labelPrefix) => {
            const raw = String(rawText || '').trim();
            if (!raw || raw === '-') return formatPecahanMatematika(raw || '-');
            if (!/\[IMG:/i.test(raw)) return formatPecahanMatematika(raw);
            const parts = raw.split('|').map(x => x.trim()).filter(Boolean);
            if (parts.length <= 1) {
              return renderKontenOpsi(raw, labelPrefix);
            }
            return `<div class="ljm-pipe-list">` + parts.map((p, pIdx) =>
              `<div class="ljm-pipe-item"><span class="jodoh-premis-num" style="min-width:20px;height:20px;font-size:0.72rem;">${pIdx + 1}</span><div>${renderKontenOpsi(p, labelPrefix + ' #' + (pIdx + 1))}</div></div>`
            ).join('') + `</div>`;
          };

          let opsiDetail = '';
          if (s.jenis === 'PG' || s.jenis === 'MCMA') {
            const listOpsi = [
              { k: 'A', t: s.opsiA }, { k: 'B', t: s.opsiB }, { k: 'C', t: s.opsiC }, { k: 'D', t: s.opsiD }, { k: 'E', t: s.opsiE }
            ].filter(o => o.t);
            const hasOptImages = listOpsi.some(o => parseKontenOpsi(o.t).hasImage);
            const selectedCodes = String(jwbMurid || '').toUpperCase().split(',').map(x => x.trim()).filter(Boolean);
            const keyCodes = showKey ? String(s.kunci || '').toUpperCase().split(',').map(x => x.trim()).filter(Boolean) : [];
            opsiDetail = `<div class="opt-list ${hasOptImages ? 'has-opt-images' : ''}" style="margin:6px 0;">` +
              listOpsi.map(o => {
                const isSel = selectedCodes.includes(o.k);
                const isKey = keyCodes.includes(o.k);
                return `
                  <div class="opt-item ${isSel ? 'selected' : ''} ${isKey ? 'preview-key-correct' : ''}" style="cursor:default; padding:8px 11px;">
                    <div class="opt-key">${o.k}</div>
                    <div style="flex:1; min-width:0;">${renderKontenOpsi(o.t, 'Opsi ' + o.k + ' (Soal No. ' + s.no + ')')}</div>
                  </div>`;
              }).join('') + '</div>';
          } else if (s.jenis === 'BS') {
            const listPernyataan = [s.opsiA, s.opsiB, s.opsiC, s.opsiD, s.opsiE].filter(Boolean);
            const ansBS = String(jwbMurid || '').toUpperCase().split(',').map(x => x.trim());
            const keyBS = String(s.kunci || '').toUpperCase().split(',').map(x => x.trim());
            if (listPernyataan.length > 0) {
              opsiDetail = `<table class="bs-table" style="margin:6px 0; font-size:0.84rem;"><thead><tr><th>Pernyataan</th><th style="width:95px;text-align:center;">Jwb Murid</th>${showKey ? '<th style="width:85px;text-align:center;">Kunci</th>' : ''}</tr></thead><tbody>` +
                listPernyataan.map((pText, pIdx) => `
                  <tr>
                    <td>${renderKontenOpsi(pText, 'Pernyataan ' + (pIdx + 1) + ' (Soal No. ' + s.no + ')')}</td>
                    <td style="text-align:center; font-weight:800;">${escapeHtml(ansBS[pIdx] || '-')}</td>
                    ${showKey ? `<td style="text-align:center; font-weight:800; color:#166534;">${escapeHtml(keyBS[pIdx] || '-')}</td>` : ''}
                  </tr>`).join('') + `</tbody></table>`;
            }
          } else if (s.jenis === 'JODOH') {
            const rawPairs = [s.opsiA, s.opsiB, s.opsiC, s.opsiD, s.opsiE].filter(Boolean);
            const ansJodoh = String(jwbMurid || '').split('|').map(x => x.trim());
            if (rawPairs.length > 0) {
              opsiDetail = `<div style="margin:6px 0;">` + rawPairs.map((pairStr, pIdx) => {
                const splitPair = pairStr.split('==');
                const premisTxt = (splitPair[0] || '').trim();
                const kunciTxt = splitPair.slice(1).join('==').trim();
                const jwbItemTxt = ansJodoh[pIdx] || '-';
                return `
                  <div class="jodoh-row" style="padding:8px 10px; margin-bottom:6px;">
                    <div class="jodoh-premis-card" style="padding:6px 9px;">
                      <span class="jodoh-premis-num">${pIdx + 1}</span>
                      <div style="flex:1; min-width:0;">${renderKontenOpsi(premisTxt, 'Premis ' + (pIdx + 1) + ' (Soal No. ' + s.no + ')')}</div>
                    </div>
                    <div style="font-size:0.84rem;">
                      <div><strong>Pilihan Murid:</strong> ${renderKontenOpsi(jwbItemTxt, 'Jawaban Murid #' + (pIdx + 1))}</div>
                      ${showKey ? `<div style="margin-top:4px; color:#166534;"><strong>Pasangan Kunci:</strong> ${renderKontenOpsi(kunciTxt, 'Pasangan Kunci #' + (pIdx + 1))}</div>` : ''}
                    </div>
                  </div>`;
              }).join('') + `</div>`;
            }
          }

          let catatanKoreksiHtml = '';
          if (showScoreAndNotes) {
            const noteAi = String(aiNotesMap[s.no] || '').trim();
            const noteGuru = String(guruNotesMap[s.no] || '').trim();
            if (noteGuru) {
              catatanKoreksiHtml += `
                <div class="ljm-catatan-box ljm-catatan-guru">
                  <strong>Catatan Perbaikan Guru:</strong> ${escapeHtml(noteGuru)}
                </div>`;
            }
            if (noteAi) {
              catatanKoreksiHtml += `
                <div class="ljm-catatan-box ljm-catatan-ai">
                  <strong>Catatan / Saran AI:</strong> ${escapeHtml(noteAi)}
                </div>`;
            }
          }

          const keyBox = showKey
            ? `<div style="margin-top:6px; padding:6px 10px; background:#f0fdf4; border-left:3px solid #16a34a; font-size:0.83rem;">
                 <strong>Kunci Jawaban:</strong> ${renderSegmenPipeLjm(s.kunci || s.kataKunciUraian || 'Sesuai Rubrik / Koreksi Guru', 'Kunci Soal No. ' + s.no)}
               </div>`
            : '';

          return `
            <div class="ljm-item">
              <div style="display:flex; justify-content:space-between; align-items:center; gap:8px; margin-bottom:4px;">
                <strong>Soal No. ${s.no} (${escapeHtml(s.jenis)})</strong>
                ${badgeStatus}
              </div>
              ${s.stimulus ? `<div style="font-size:0.84rem; color:#475569; margin-bottom:4px;">${formatPecahanMatematika(s.stimulus)}</div>` : ''}
              ${(s.linkGambar || s.gambarUrl) ? `<div style="margin:6px 0;"><img src="${escapeHtml(konversiUrlPreviewGambar(s.linkGambar || s.gambarUrl))}" alt="Gambar Soal No. ${s.no}" style="max-width:260px; max-height:180px; border-radius:8px; border:1px solid #cbd5e1; cursor:zoom-in;" onclick="bukaZoomGambarOpsi(this.src, 'Gambar Soal No. ${s.no}')" /></div>` : ''}
              <div style="font-weight:600; margin-bottom:4px;">${formatPecahanMatematika(s.pertanyaan)}</div>
              ${opsiDetail}
              <div style="margin-top:6px; font-size:0.88rem;">
                <strong>Jawaban Peserta:</strong> <span class="cbt-script-text" dir="auto" style="color:var(--primary-dark); font-weight:700;">${renderSegmenPipeLjm(jwbMurid, 'Jawaban Peserta Soal No. ' + s.no)}</span>
              </div>
              ${catatanKoreksiHtml}
              ${keyBox}
            </div>`;
        }).join('');

        const barisNilaiHeader = showScoreAndNotes
          ? `<tr><td>Nilai Akhir / Status</td><td><strong style="font-size:1.05rem; color:var(--primary);">${selectedHasil.nilaiAkhir}</strong> — ${escapeHtml(selectedHasil.status)}</td></tr>`
          : `<tr><td>Mode Lembar</td><td><strong>Lembar Review / Remedial Murid</strong> (Kunci &amp; Skor Disembunyikan)</td></tr>`;

        ljmDocHtml = `
          <div class="ljm-sheet" id="ljmPrintableDocument">
            <div class="kop-cetak">
              <img src="${escapeHtml(schoolBranding.logoUrl)}" alt="Logo ${escapeHtml(schoolBranding.namaSekolah)}" />
              <div>
                ${schoolBranding.alamatSekolah ? `<div style="font-size:0.82rem; font-weight:700;">${escapeHtml(schoolBranding.alamatSekolah)}</div>` : ''}
                <div style="font-size:1.15rem; font-weight:800;">${escapeHtml(schoolBranding.namaSekolah.toUpperCase())}</div>
                <div style="font-size:0.85rem; font-weight:700; color:var(--primary);">LEMBAR JAWAB MURID (LJM) — ${escapeHtml(d.config.Judul_Ujian || 'ASESMEN CBT')}</div>
              </div>
            </div>

            <table class="receipt-table" style="margin-top:0;">
              <tr><td>Nama Peserta</td><td>${escapeHtml(selectedHasil.namaMurid)} (Absen: ${escapeHtml(selectedHasil.noAbsen)}) ${buildBadgeSesiUjianProktor(selectedHasil)}</td></tr>
              <tr><td>Mata Pelajaran</td><td>${escapeHtml(selectedHasil.mapel)}</td></tr>
              <tr><td>Sesi Asesmen</td><td>${buildBadgeSesiUjianProktor(selectedHasil)}</td></tr>
              <tr><td>Waktu Selesai / Durasi</td><td>${escapeHtml(formatTimestampIndonesia(selectedHasil.timestamp))} (${selectedHasil.durasiMenit} menit)</td></tr>
              ${barisNilaiHeader}
            </table>

            ${itemsHtml}
          </div>`;
      }

      document.getElementById('proctorContentContainer').innerHTML = `
        <div class="card" style="margin-bottom:14px;">
          <div style="display:flex; flex-wrap:wrap; align-items:center; justify-content:space-between; gap:10px;">
            <div style="display:flex; flex-wrap:wrap; align-items:center; gap:10px;">
              ${buildSelectFilterSesiProktor('renderTabLjm()')}
              <select class="form-control" style="width:auto; min-width:240px;" onchange="proctorState.selectedLjmAbsen=this.value; renderTabLjm();">
                ${optsMurid || '<option value="">Belum ada peserta selesai</option>'}
              </select>
              <label style="display:inline-flex; align-items:center; gap:6px; font-weight:700; font-size:0.85rem; cursor:pointer; background:#eff6ff; color:#1e3a8a; padding:8px 12px; border-radius:9px; border:1px solid #bfdbfe;">
                <input type="checkbox" ${proctorState.showLjmScoreAndNotes ? 'checked' : ''} onchange="proctorState.showLjmScoreAndNotes=this.checked; renderTabLjm();" />
                <span>Tampilkan Skor &amp; Catatan Koreksi</span>
              </label>
              <label style="display:inline-flex; align-items:center; gap:6px; font-weight:700; font-size:0.85rem; cursor:pointer; background:#f0fdf4; color:#166534; padding:8px 12px; border-radius:9px; border:1px solid #bbf7d0;">
                <input type="checkbox" ${proctorState.showLjmKey ? 'checked' : ''} onchange="proctorState.showLjmKey=this.checked; renderTabLjm();" />
                <span>Tampilkan Kunci Jawaban</span>
              </label>
            </div>
            <button type="button" class="btn btn-primary btn-sm" onclick="cetakDokumenPdf('ljmPrintableDocument')">🖨 Ekspor / Cetak PDF LJM</button>
          </div>
        </div>
        ${ljmDocHtml}
      `;
      renderMatematikaContainer('proctorContentContainer');
    }

    // =========================================================
    // TAB 4: HASIL KOREKSI JAWABAN & KOREKSI MANUAL URAIAN GURU (TAHAP B)
    // =========================================================
    function getStatusKontrolPenilaian(h) {
      const hasManual = (h.skorUraianGuru !== '' && h.skorUraianGuru !== null && !isNaN(Number(h.skorUraianGuru))) ||
        h.statusKoreksi === 'Dikoreksi Manual Guru';
      if (hasManual) return 'Dikoreksi Manual Guru';
      if (h.status === 'PENDING_AI' || h.statusKoreksi === 'Belum Terkoreksi AI') return 'Belum Terkoreksi AI';
      return 'Terkoreksi AI';
    }

    function renderBadgeKontrolPenilaian(statusKontrol) {
      if (statusKontrol === 'Dikoreksi Manual Guru') {
        return '<span class="badge badge-guru-done">✎ Dikoreksi Manual Guru</span>';
      }
      if (statusKontrol === 'Belum Terkoreksi AI') {
        return '<span class="badge badge-abk">⏳ Belum Terkoreksi AI</span>';
      }
      return '<span class="badge badge-online">✓ Terkoreksi AI</span>';
    }

    function renderTabKoreksi() {
      const d = proctorState.data;
      const mapel = proctorState.selectedMapel;
      const hasilSelesaiAll = d.hasilList
        .filter(h => h.mapel === mapel && h.status !== 'DRAFT_AKTIF');
      const hasilSelesai = filterHasilBySesiProktor(hasilSelesaiAll);

      const soalMapel = d.soalList.filter(s => s.mapel === mapel).sort((a, b) => a.no - b.no);
      const totalMaksUraian = soalMapel
        .filter(s => s.jenis === 'ISIAN' || s.jenis === 'URAIAN')
        .reduce((acc, s) => acc + Math.round(Number(s.skorMaks || 0)), 0);

      const jmlBelumTerkoreksiAi = hasilSelesai.filter(h => getStatusKontrolPenilaian(h) === 'Belum Terkoreksi AI').length;

      const rowsHtml = hasilSelesai.map(h => {
        const statusKontrol = getStatusKontrolPenilaian(h);
        const badgeKontrol = renderBadgeKontrolPenilaian(statusKontrol);
        const isTuntas = Number(h.nilaiAkhir || 0) >= Number(d.config.KKTP || 76);
        const subKet = statusKontrol === 'Belum Terkoreksi AI'
          ? '<div style="font-size:0.74rem; color:#92400e; margin-top:3px;">Menunggu evaluasi AI</div>'
          : `<div style="font-size:0.74rem; color:${isTuntas ? '#166534' : '#991b1b'}; font-weight:700; margin-top:3px;">${isTuntas ? 'Tuntas (≥ KKTP)' : 'Remedial (< KKTP)'}</div>`;

        const saranUraianInfo = totalMaksUraian > 0
          ? `<strong>${h.saranUraian}</strong> <span style="font-size:0.78rem; color:var(--muted);">/ ${totalMaksUraian}</span>`
          : `<strong>${h.saranUraian}</strong>`;
        const ljmTargetKey = escapeJsAttr(String(h.rowIndex || h.noAbsen));

        return `
          <tr data-has-sesi-badge="1">
            <td><strong>${escapeHtml(h.noAbsen)}</strong></td>
            <td>
              <div style="display:flex; flex-wrap:wrap; align-items:center; gap:6px;">
                <span>${escapeHtml(h.namaMurid)}</span>
                ${buildBadgeSesiUjianProktor(h)}
              </div>
            </td>
            <td>${h.skorObyektif}</td>
            <td>${saranUraianInfo}</td>
            <td>${
              totalMaksUraian === 0
                ? '<span style="font-size:0.82rem; color:var(--muted);">—</span>'
                : (h.skorUraianGuru !== '' && h.skorUraianGuru !== null && !isNaN(Number(h.skorUraianGuru))
                    ? `<span class="badge badge-guru-done" style="font-weight:700;">${Math.round(Number(h.skorUraianGuru))} / ${totalMaksUraian}</span>`
                    : '<span style="font-size:0.82rem; color:var(--muted); font-style:italic;">Auto AI</span>')
            }</td>
            <td><strong style="font-size:0.98rem;">${h.nilaiAkhir}</strong></td>
            <td>${badgeKontrol}${subKet}</td>
            <td class="no-print" style="white-space:nowrap;">
              <button type="button" class="btn btn-primary btn-sm" onclick="bukaModalDetailKoreksi(${h.rowIndex})" title="Buka Detail Jawaban & Koreksi Manual Guru">🔍 Detail</button>
              <button type="button" class="btn btn-outline btn-sm" onclick="bukaLjmMurid('${ljmTargetKey}')" title="Buka Lembar Jawab Murid">📄 LJM</button>
            </td>
          </tr>`;
      }).join('');

      document.getElementById('proctorContentContainer').innerHTML = `
        <div class="card" id="rekapKoreksiPrintArea">
          <div style="display:flex; flex-wrap:wrap; align-items:center; justify-content:space-between; gap:10px; margin-bottom:14px;">
            <div>
              <h3 style="margin:0; font-size:1.05rem;">Rekap Hasil Koreksi Jawaban — ${escapeHtml(mapel || '')}</h3>
              <div style="font-size:0.82rem; color:var(--muted);">
                KKTP: <strong>${d.config.KKTP || 76}</strong> • Menampilkan <strong>${hasilSelesai.length}</strong> data hasil • Formula Nilai Akhir: <code>(Total Poin Diperoleh / Total Poin Maksimal) × 100</code>.
              </div>
            </div>
            <div style="display:flex; gap:8px; flex-wrap:wrap; align-items:center;" class="no-print">
              ${buildSelectFilterSesiProktor('renderTabKoreksi()')}
              <button type="button" class="btn btn-success btn-sm" onclick="jalankanKalkulasiUlangSemua()" ${hasilSelesai.length === 0 ? 'disabled' : ''}>
                🔄 Kalkulasi &amp; Koreksi Ulang Semua (Pasca Ubah Kunci)
              </button>
              <button type="button" class="btn btn-warning btn-sm" onclick="jalankanProsesUlangAI()">
                🤖 Koreksi Ulang Semua Isian/Uraian dengan AI${jmlBelumTerkoreksiAi > 0 ? ' (' + jmlBelumTerkoreksiAi + ' Belum Terkoreksi)' : ''}
              </button>
              <button type="button" class="btn btn-primary btn-sm" onclick="cetakDokumenPdf('rekapKoreksiPrintArea', 'REKAP HASIL KOREKSI JAWABAN — ${escapeHtml(mapel)}')">🖨 Ekspor PDF Rekap</button>
            </div>
          </div>

          <div class="table-wrap">
            <table class="data-table">
              <thead>
                <tr>
                  <th>Absen</th>
                  <th>Nama Murid</th>
                  <th>Skor Obyektif</th>
                  <th>Saran Uraian</th>
                  <th>Uraian Guru</th>
                  <th>Nilai Akhir</th>
                  <th>Keterangan</th>
                  <th class="no-print">Detail</th>
                </tr>
              </thead>
              <tbody>${rowsHtml || '<tr><td colspan="8" style="text-align:center;">Belum ada data hasil koreksi untuk mata pelajaran ini.</td></tr>'}</tbody>
            </table>
          </div>
        </div>
      `;
    }

    function jalankanProsesUlangAI() {
      const d = proctorState.data;
      const mapel = proctorState.selectedMapel;
      const hasilSelesai = d.hasilList.filter(h => h.mapel === mapel && h.status !== 'DRAFT_AKTIF');
      const jmlPending = hasilSelesai.filter(h => getStatusKontrolPenilaian(h) === 'Belum Terkoreksi AI').length;

      if (jmlPending === 0) {
        bukaDialogCbt({
          type: 'success',
          title: 'Tidak Ada Antrean Pending AI',
          message: 'Seluruh jawaban Isian/Uraian pada mata pelajaran ' + mapel + ' sudah terkoreksi. Data berstatus "Dikoreksi Manual Guru" tetap dilindungi dan tidak ditimpa.',
          confirmText: 'Mengerti'
        });
        return;
      }

      bukaDialogCbt({
        type: 'warning',
        title: 'Koreksi Ulang dengan Gemini AI?',
        message: 'Sistem akan memproses ulang penilaian AI untuk ' + jmlPending + ' murid berstatus "Belum Terkoreksi AI" pada mapel ' + mapel + '. Nilai murid yang sudah berstatus "Dikoreksi Manual Guru" tidak akan ditimpa.',
        cancelText: 'Batal',
        confirmText: 'Ya, Proses Ulang AI',
        onConfirm: () => {
          const overlay = document.getElementById('refreshLoadingOverlay');
          const titleTxt = document.getElementById('refreshLoadingTitle');
          const statusTxt = document.getElementById('refreshLoadingText');
          if (titleTxt) titleTxt.textContent = 'Memproses Koreksi Gemini AI';
          if (statusTxt) statusTxt.textContent = 'Mengevaluasi jawaban Isian & Uraian yang tertunda...';
          if (overlay) overlay.classList.add('open');

          google.script.run
            .withSuccessHandler(res => {
              if (overlay) overlay.classList.remove('open');
              if (res && res.success) {
                muatDataProktor(false);
                bukaDialogCbt({
                  type: 'success',
                  title: 'Koreksi Ulang AI Selesai',
                  message: 'Berhasil menilai ulang ' + (res.processed || 0) + ' murid berstatus Belum Terkoreksi AI (data Dikoreksi Manual Guru tetap aman).',
                  confirmText: 'OK'
                });
              } else {
                bukaDialogCbt({
                  type: 'error',
                  title: 'Koreksi AI Tertunda',
                  message: (res && res.message) || 'Pastikan Gemini API Key sudah diisi pada Pengaturan Aplikasi.',
                  confirmText: 'Tutup'
                });
              }
            })
            .withFailureHandler(err => {
              if (overlay) overlay.classList.remove('open');
              bukaDialogCbt({
                type: 'error',
                title: 'Gangguan Server',
                message: err.message,
                confirmText: 'Tutup'
              });
            })
            .prosesUlangPendingAI({ mapel: mapel });
        }
      });
    }

    function jalankanKalkulasiUlangSemua() {
      const d = proctorState.data;
      const mapel = proctorState.selectedMapel;
      const hasilSelesai = d.hasilList.filter(h => h.mapel === mapel && h.status !== 'DRAFT_AKTIF');

      if (hasilSelesai.length === 0) {
        bukaDialogCbt({
          type: 'warning',
          title: 'Belum Ada Data Peserta',
          message: 'Belum ada peserta yang menyelesaikan ujian pada mata pelajaran ' + (mapel || '-') + '.',
          confirmText: 'Mengerti'
        });
        return;
      }

      bukaDialogCbt({
        type: 'warning',
        title: 'Kalkulasi & Koreksi Ulang Semua Hasil?',
        message: 'Seluruh skor obyektif (PG, MCMA, BS, JODOH) dan koreksi AI (Isian/Uraian) untuk semua ' + hasilSelesai.length + ' peserta pada mapel ' + mapel + ' akan dihitung ulang menyesuaikan kunci jawaban & bobot terbaru di Bank Soal. Nilai "Uraian Guru" yang sudah dikoreksi manual tetap dilindungi.',
        cancelText: 'Batal',
        confirmText: 'Ya, Kalkulasi & Koreksi Ulang',
        onConfirm: () => {
          const overlay = document.getElementById('refreshLoadingOverlay');
          const titleTxt = document.getElementById('refreshLoadingTitle');
          const statusTxt = document.getElementById('refreshLoadingText');
          if (titleTxt) titleTxt.textContent = 'Mengkalkulasi & Mengoreksi Ulang Semua Hasil';
          if (statusTxt) statusTxt.textContent = 'Menghitung ulang skor obyektif dan koreksi AI untuk ' + hasilSelesai.length + ' peserta mapel ' + mapel + '...';
          if (overlay) overlay.classList.add('open');

          google.script.run
            .withSuccessHandler(res => {
              if (overlay) overlay.classList.remove('open');
              muatDataProktor(false);

              if (res && res.success) {
                bukaDialogCbt({
                  type: 'success',
                  title: 'Kalkulasi & Koreksi Ulang Selesai',
                  message: 'Berhasil mengkalkulasi ulang ' + (res.processed || 0) + ' dari ' + (res.totalSiswa || hasilSelesai.length) + ' peserta pada mapel ' + mapel + ' sesuai kunci jawaban terbaru.',
                  confirmText: 'OK'
                });
              } else {
                const infoProgres = (res && res.processed)
                  ? (' (' + res.processed + ' dari ' + (res.totalSiswa || hasilSelesai.length) + ' peserta telah diperbarui sebelum terhenti).')
                  : '';
                bukaDialogCbt({
                  type: 'error',
                  title: 'Kalkulasi Ulang Sebagian / Tertunda',
                  message: ((res && res.message) || 'Terjadi kendala saat mengkalkulasi ulang hasil.') + infoProgres,
                  confirmText: 'Tutup'
                });
              }
            })
            .withFailureHandler(err => {
              if (overlay) overlay.classList.remove('open');
              bukaDialogCbt({
                type: 'error',
                title: 'Gangguan Server',
                message: err.message,
                confirmText: 'Tutup'
              });
            })
            .recalculateSemuaHasil({ mapel: mapel });
        }
      });
    }

    // Pengisian Uraian Guru dilakukan eksklusif melalui Modal Detail per butir soal

    // =========================================================
    // MODAL DETAIL & KOREKSI MANUAL GURU PER BUTIR ISIAN/URAIAN
    // =========================================================
    function bukaModalDetailKoreksi(rowIndex) {
      const d = proctorState.data;
      if (!d) return;
      const h = d.hasilList.find(x => x.rowIndex === rowIndex);
      if (!h) return;

      proctorState.detailKoreksiRowIndex = rowIndex;
      const soalMapel = d.soalList.filter(s => s.mapel === h.mapel).sort((a, b) => a.no - b.no);
      const totalMaksSemua = soalMapel.reduce((acc, s) => acc + Number(s.skorMaks || 0), 0);
      const statusKontrol = getStatusKontrolPenilaian(h);

      document.getElementById('detailKoreksiRowIndex').value = h.rowIndex;
      document.getElementById('detailKoreksiSkorObj').value = Number(h.skorObyektif || 0);
      document.getElementById('detailKoreksiTotalMaksSemua').value = totalMaksSemua;

      document.getElementById('detailKoreksiTitle').textContent = 'Detail & Koreksi Manual — ' + h.namaMurid;
      document.getElementById('detailKoreksiSubtitle').textContent =
        'No. Absen: ' + h.noAbsen + ' • Mata Pelajaran: ' + h.mapel + ' • Total Poin Maksimal Seluruh Soal: ' + totalMaksSemua;
      document.getElementById('detailKoreksiStatusBadge').innerHTML = renderBadgeKontrolPenilaian(statusKontrol);

      const itemsContainer = document.getElementById('detailKoreksiItemsContainer');
      const aiNotesMap = h.aiNotes || {};
      const aiScoresMap = h.aiScores || {};
      const guruScoresMap = h.guruScores || {};
      const guruNotesMap = h.guruNotes || {};

      const uraianEntries = [];
      soalMapel.forEach((s, idx) => {
        if (s.jenis === 'ISIAN' || s.jenis === 'URAIAN') {
          uraianEntries.push({ soal: s, idx: idx });
        }
      });

      if (uraianEntries.length === 0) {
        itemsContainer.innerHTML = `
          <div style="background:#f8fafc; border:1px dashed #cbd5e1; border-radius:10px; padding:18px; text-align:center; color:var(--muted);">
            Mata pelajaran <strong>${escapeHtml(h.mapel)}</strong> tidak memiliki butir soal bertipe <strong>ISIAN</strong> maupun <strong>URAIAN</strong>.
          </div>`;
      } else {
        itemsContainer.innerHTML = uraianEntries.map(entry => {
          const s = entry.soal;
          const idx = entry.idx;
          const maksBulat = Math.max(0, Math.round(Number(s.skorMaks || 0)));
          const jwbSiswa = h.jawabanArr[idx] || '-';
          const skorButirSaatIni = h.skorButirArr[idx] !== '' ? Math.round(Number(h.skorButirArr[idx])) : 0;
          const skorAiButir = aiScoresMap[s.no] !== undefined ? Math.round(Number(aiScoresMap[s.no])) : skorButirSaatIni;
          const catatanAiButir = String(aiNotesMap[s.no] || '').trim() ||
            (statusKontrol === 'Belum Terkoreksi AI'
              ? 'Belum dikoreksi otomatis oleh AI (status PENDING_AI).'
              : 'Dinilai otomatis oleh Gemini AI berdasarkan kesesuaian makna jawaban.');

          const nilaiInputGuru = guruScoresMap[s.no] !== undefined
            ? Math.max(0, Math.min(maksBulat, Math.round(Number(guruScoresMap[s.no]))))
            : Math.max(0, Math.min(maksBulat, skorAiButir));
          const catatanGuruButir = String(guruNotesMap[s.no] || '').trim();
          const kunciAcuan = [s.kunci, s.kataKunciUraian].filter(Boolean).join(' | ');

          return `
            <div class="koreksi-item-card" data-no-soal="${s.no}" data-soal-idx="${idx}" data-max-skor="${maksBulat}">
              <div style="display:flex; flex-wrap:wrap; justify-content:space-between; align-items:center; gap:8px; margin-bottom:6px;">
                <div>
                  <span class="soal-no-badge" style="font-size:0.82rem; padding:3px 9px;">Soal No. ${s.no}</span>
                  <span class="soal-type-tag" style="margin-left:5px;">${escapeHtml(s.jenis)}</span>
                </div>
                <span class="badge badge-info">Poin Maksimal: ${maksBulat}</span>
              </div>

              ${s.stimulus ? `<div style="font-size:0.84rem; color:#475569; margin-bottom:4px;">${formatPecahanMatematika(s.stimulus)}</div>` : ''}
              <div style="font-weight:700; margin-bottom:6px;">${formatPecahanMatematika(s.pertanyaan)}</div>
              <div style="font-size:0.8rem; color:#166534; margin-bottom:8px;">
                <strong>Acuan Kunci:</strong> ${formatPecahanMatematika(kunciAcuan || '(Penilaian kontekstual)')}
              </div>

              <div style="background:#f8fafc; border:1px solid #e2e8f0; border-radius:8px; padding:9px 12px; font-size:0.88rem;">
                <div style="font-size:0.76rem; font-weight:800; color:var(--muted); text-transform:uppercase; margin-bottom:2px;">Jawaban Murid</div>
                <div class="cbt-script-text" dir="auto" style="font-weight:600; color:var(--text);">${formatPecahanMatematika(jwbSiswa)}</div>
              </div>

              <div class="koreksi-ai-box ${statusKontrol === 'Belum Terkoreksi AI' ? 'is-pending' : ''}">
                <div style="font-weight:800; color:${statusKontrol === 'Belum Terkoreksi AI' ? '#92400e' : '#166534'};">
                  🤖 Skor AI: ${skorAiButir} / ${maksBulat} poin
                </div>
                <div style="margin-top:3px; color:#334155;">
                  <strong>Catatan/Saran AI:</strong> ${escapeHtml(catatanAiButir)}
                </div>
              </div>

              <div class="grid-2" style="margin-top:10px; align-items:start;">
                <div class="form-group" style="margin-bottom:0;">
                  <label>Skor Koreksi Guru (Bulat 0 s.d. ${maksBulat}) *</label>
                  <input type="number" step="1" min="0" max="${maksBulat}" value="${nilaiInputGuru}"
                    autocomplete="off" class="form-control input-skor-guru-butir"
                    oninput="updateLivePreviewDetailKoreksi()"
                    onchange="clampInputSkorGuruButir(this, ${maksBulat})" required />
                </div>
                <div class="form-group" style="margin-bottom:0;">
                  <label>Catatan Koreksi Guru (Ditampilkan di LJM Remedial)</label>
                  <textarea rows="2" class="form-control input-catatan-guru-butir"
                    placeholder="Tulis catatan perbaikan / apresiasi untuk murid...">${escapeHtml(catatanGuruButir)}</textarea>
                </div>
              </div>
            </div>`;
        }).join('');
      }

      renderMatematikaContainer(itemsContainer);
      updateLivePreviewDetailKoreksi();
      document.getElementById('modalDetailKoreksiGuru').classList.add('open');
    }

    function clampInputSkorGuruButir(inputEl, maxSkor) {
      let val = Math.round(Number(inputEl.value));
      if (isNaN(val) || val < 0) val = 0;
      if (val > maxSkor) val = maxSkor;
      inputEl.value = val;
      updateLivePreviewDetailKoreksi();
    }

    function updateLivePreviewDetailKoreksi() {
      const skorObj = Number(document.getElementById('detailKoreksiSkorObj').value || 0);
      const totalMaksSemua = Number(document.getElementById('detailKoreksiTotalMaksSemua').value || 0);
      const cards = document.querySelectorAll('#detailKoreksiItemsContainer .koreksi-item-card');

      let totalUraianGuru = 0;
      cards.forEach(card => {
        const maxSkor = Number(card.getAttribute('data-max-skor') || 0);
        const inp = card.querySelector('.input-skor-guru-butir');
        let v = Math.round(Number(inp ? inp.value : 0));
        if (isNaN(v) || v < 0) v = 0;
        if (v > maxSkor) v = maxSkor;
        totalUraianGuru += v;
      });

      const totalPoinDiperoleh = skorObj + totalUraianGuru;
      const nilaiAkhirEstimasi = totalMaksSemua > 0
        ? Math.round((totalPoinDiperoleh / totalMaksSemua) * 1000) / 10
        : 0;

      const summaryBar = document.getElementById('detailKoreksiSummaryBar');
      if (summaryBar) {
        summaryBar.innerHTML = `
          <div><span style="color:var(--muted);">Skor Obyektif:</span><br><strong>${skorObj}</strong></div>
          <div><span style="color:var(--muted);">Total Uraian Guru:</span><br><strong style="color:#1e40af;">${totalUraianGuru}</strong></div>
          <div><span style="color:var(--muted);">Total Poin Diperoleh:</span><br><strong>${totalPoinDiperoleh} / ${totalMaksSemua}</strong></div>
          <div><span style="color:var(--muted);">Nilai Akhir Baru:</span><br><strong style="font-size:1.05rem; color:var(--primary);">${nilaiAkhirEstimasi}</strong></div>
        `;
      }
    }

    function tutupModalDetailKoreksi() {
      document.getElementById('modalDetailKoreksiGuru').classList.remove('open');
    }

    function handleSimpanDetailKoreksiGuru(e) {
      e.preventDefault();
      const rowIndex = Number(document.getElementById('detailKoreksiRowIndex').value || 0);
      if (!rowIndex) return;

      const cards = document.querySelectorAll('#detailKoreksiItemsContainer .koreksi-item-card');
      const items = [];
      cards.forEach(card => {
        const noSoal = Number(card.getAttribute('data-no-soal') || 0);
        const soalIdx = Number(card.getAttribute('data-soal-idx') || 0);
        const maxSkor = Number(card.getAttribute('data-max-skor') || 0);
        const inpSkor = card.querySelector('.input-skor-guru-butir');
        const inpNote = card.querySelector('.input-catatan-guru-butir');

        let skorBulat = Math.round(Number(inpSkor ? inpSkor.value : 0));
        if (isNaN(skorBulat) || skorBulat < 0) skorBulat = 0;
        if (skorBulat > maxSkor) skorBulat = maxSkor;

        items.push({
          noSoal: noSoal,
          soalIndex: soalIdx,
          skorGuru: skorBulat,
          catatanGuru: inpNote ? inpNote.value.trim() : ''
        });
      });

      const btn = document.getElementById('btnSimpanDetailKoreksi');
      btn.disabled = true;
      btn.textContent = 'Menyimpan Koreksi...';

      google.script.run
        .withSuccessHandler(res => {
          btn.disabled = false;
          btn.textContent = '💾 Simpan Koreksi Manual Guru';
          if (res && res.success) {
            tutupModalDetailKoreksi();
            muatDataProktor(false);
            bukaDialogCbt({
              type: 'success',
              title: 'Koreksi Manual Guru Tersimpan',
              message: 'Kolom Uraian Guru diisi (' + res.uraianGuru + ' poin), status diubah menjadi "Dikoreksi Manual Guru", dan Nilai Akhir dihitung ulang menjadi ' + res.nilaiAkhir + '.',
              confirmText: 'OK'
            });
          } else {
            bukaDialogCbt({
              type: 'error',
              title: 'Gagal Menyimpan Koreksi',
              message: (res && res.message) || 'Terjadi kesalahan saat menyimpan koreksi guru.',
              confirmText: 'Tutup'
            });
          }
        })
        .withFailureHandler(err => {
          btn.disabled = false;
          btn.textContent = '💾 Simpan Koreksi Manual Guru';
          bukaDialogCbt({
            type: 'error',
            title: 'Gangguan Server',
            message: err.message,
            confirmText: 'Tutup'
          });
        })
        .simpanKoreksiManualGuru({
          rowIndex: rowIndex,
          items: items
        });
    }

    // =========================================================
    // TAB 5: ANALISIS NILAI & ANALISIS BUTIR SOAL
    // =========================================================
    function renderTabAnalisis() {
      const d = proctorState.data;
      const mapel = proctorState.selectedMapel;
      const kktp = Number(d.config.KKTP || 76);
      const hasilSelesaiAll = d.hasilList.filter(h => h.mapel === mapel && h.status !== 'DRAFT_AKTIF');
      const hasilSelesai = filterHasilBySesiProktor(hasilSelesaiAll);
      const soalMapel = d.soalList.filter(s => s.mapel === mapel).sort((a, b) => a.no - b.no);

      if (hasilSelesaiAll.length === 0) {
        document.getElementById('proctorContentContainer').innerHTML =
          '<div class="card" style="text-align:center; padding:28px;">Belum ada data nilai selesai untuk dianalisis pada mata pelajaran <strong>' + escapeHtml(mapel) + '</strong>.</div>';
        return;
      }

      if (hasilSelesai.length === 0) {
        document.getElementById('proctorContentContainer').innerHTML = `
          <div class="card" style="text-align:center; padding:28px;">
            <div style="margin-bottom:12px;">${buildSelectFilterSesiProktor('renderTabAnalisis()')}</div>
            <div>Tidak ada data nilai selesai untuk filter sesi yang dipilih pada mata pelajaran <strong>${escapeHtml(mapel)}</strong>.</div>
          </div>`;
        return;
      }

      const nilaiArr = hasilSelesai.map(h => Number(h.nilaiAkhir || 0));
      const rataRata = (nilaiArr.reduce((a, b) => a + b, 0) / nilaiArr.length).toFixed(1);
      const tertinggi = Math.max(...nilaiArr).toFixed(1);
      const terendah = Math.min(...nilaiArr).toFixed(1);
      const jmlTuntas = nilaiArr.filter(v => v >= kktp).length;
      const persenTuntas = Math.round((jmlTuntas / nilaiArr.length) * 100);

      // Analisis per Butir Soal
      const analisisButirRows = soalMapel.map((s, idx) => {
        let totalSkorPeroleh = 0;
        let jmlBenarPenuh = 0;
        hasilSelesai.forEach(h => {
          const sb = Number(h.skorButirArr[idx] || 0);
          totalSkorPeroleh += sb;
          if (s.skorMaks > 0 && sb >= s.skorMaks) jmlBenarPenuh++;
        });
        const dayaSerap = s.skorMaks > 0
          ? Math.round((totalSkorPeroleh / (hasilSelesai.length * s.skorMaks)) * 100)
          : 0;

        let kategori = '<span class="badge badge-online">Mudah / Dikuasai</span>';
        if (dayaSerap < 40) kategori = '<span class="badge badge-offline">Sukar (Perlu Pengulangan)</span>';
        else if (dayaSerap < 75) kategori = '<span class="badge badge-abk">Sedang</span>';

        return `
          <tr>
            <td><strong>${s.no}</strong></td>
            <td>${escapeHtml(s.jenis)}</td>
            <td>${escapeHtml(s.pertanyaan.slice(0, 75))}${s.pertanyaan.length > 75 ? '...' : ''}</td>
            <td>${jmlBenarPenuh} / ${hasilSelesai.length} murid</td>
            <td><strong>${dayaSerap}%</strong></td>
            <td>${kategori}</td>
          </tr>`;
      }).join('');

      const daftarPesertaAnalisisRows = hasilSelesai.map(h => {
        const isTuntas = Number(h.nilaiAkhir || 0) >= kktp;
        return `
          <tr>
            <td><strong>${escapeHtml(h.noAbsen)}</strong></td>
            <td>
              <div style="display:flex; flex-wrap:wrap; align-items:center; gap:6px;">
                <span>${escapeHtml(h.namaMurid)}</span>
                ${buildBadgeSesiUjianProktor(h)}
              </div>
            </td>
            <td><strong>${h.nilaiAkhir}</strong></td>
            <td>${isTuntas ? '<span class="badge badge-online">✔ Tuntas</span>' : '<span class="badge badge-offline">⚠ Remedial</span>'}</td>
          </tr>`;
      }).join('');

      document.getElementById('proctorContentContainer').innerHTML = `
        <div class="card" id="analisisPrintArea">
          <div style="display:flex; flex-wrap:wrap; align-items:center; justify-content:space-between; gap:10px; margin-bottom:14px;">
            <div>
              <h3 style="margin:0; font-size:1.05rem;">Laporan Analisis Nilai &amp; Butir Soal — ${escapeHtml(mapel)}</h3>
              <div style="font-size:0.82rem; color:var(--muted);">Berdasarkan <strong>${hasilSelesai.length}</strong> data hasil selesai • KKTP: ${kktp}</div>
            </div>
            <div style="display:flex; gap:8px; flex-wrap:wrap; align-items:center;" class="no-print">
              ${buildSelectFilterSesiProktor('renderTabAnalisis()')}
              <button type="button" class="btn btn-primary btn-sm" onclick="cetakDokumenPdf('analisisPrintArea', 'LAPORAN ANALISIS NILAI & BUTIR SOAL — ${escapeHtml(mapel)}')">🖨 Ekspor PDF Analisis</button>
            </div>
          </div>

          <div class="kpi-grid">
            <div class="kpi-box"><div class="kpi-label">Rata-Rata Kelas</div><div class="kpi-val">${rataRata}</div></div>
            <div class="kpi-box" style="background:#dcfce7;"><div class="kpi-label">Nilai Tertinggi</div><div class="kpi-val" style="color:#15803d;">${tertinggi}</div></div>
            <div class="kpi-box" style="background:#fee2e2;"><div class="kpi-label">Nilai Terendah</div><div class="kpi-val" style="color:#b91c1c;">${terendah}</div></div>
            <div class="kpi-box"><div class="kpi-label">Ketuntasan Klasikal</div><div class="kpi-val">${persenTuntas}% (${jmlTuntas}/${hasilSelesai.length})</div></div>
          </div>

          <h4 style="margin:14px 0 8px;">1. Analisis Daya Serap Per Butir Soal</h4>
          <div class="table-wrap" style="margin-bottom:18px;">
            <table class="data-table">
              <thead>
                <tr>
                  <th>No</th>
                  <th>Tipe</th>
                  <th>Ringkasan Butir Soal</th>
                  <th>Menjawab Sempurna</th>
                  <th>Daya Serap</th>
                  <th>Interpretasi</th>
                </tr>
              </thead>
              <tbody>${analisisButirRows}</tbody>
            </table>
          </div>

          <h4 style="margin:14px 0 8px;">2. Rincian Nilai &amp; Sesi Peserta yang Dianalisis</h4>
          <div class="table-wrap">
            <table class="data-table">
              <thead>
                <tr>
                  <th>Absen</th>
                  <th>Nama Murid &amp; Sesi</th>
                  <th>Nilai Akhir</th>
                  <th>Ketuntasan</th>
                </tr>
              </thead>
              <tbody>${daftarPesertaAnalisisRows}</tbody>
            </table>
          </div>
        </div>
      `;
    }

    // =========================================================
    // TAB 6: PROGRAM TINDAK LANJUT (REMEDIAL & PENGAYAAN)
    // =========================================================
    function renderTabTindakLanjut() {
      const d = proctorState.data;
      const mapel = proctorState.selectedMapel;
      const kktp = Number(d.config.KKTP || 76);
      const hasilSelesaiAll = d.hasilList
        .filter(h => h.mapel === mapel && h.status !== 'DRAFT_AKTIF');
      const hasilSelesai = filterHasilBySesiProktor(hasilSelesaiAll);
      const soalMapel = d.soalList.filter(s => s.mapel === mapel).sort((a, b) => a.no - b.no);

      if (hasilSelesaiAll.length === 0) {
        document.getElementById('proctorContentContainer').innerHTML =
          '<div class="card" style="text-align:center; padding:28px;">Belum ada data hasil asesmen untuk menyusun program tindak lanjut.</div>';
        return;
      }

      const remedialList = hasilSelesai.filter(h => Number(h.nilaiAkhir) < kktp);
      const pengayaanList = hasilSelesai.filter(h => Number(h.nilaiAkhir) >= kktp);

      const remedialRows = remedialList.map(h => {
        const soalSalah = [];
        soalMapel.forEach((s, idx) => {
          const sb = Number(h.skorButirArr[idx] || 0);
          if (s.skorMaks > 0 && sb < s.skorMaks) soalSalah.push('No.' + s.no);
        });
        const selisih = (kktp - Number(h.nilaiAkhir)).toFixed(1);
        const bentukLayanan = Number(selisih) > 20
          ? 'Bimbingan Individual & Pengulangan Konsep Dasar'
          : 'Bimbingan Kelompok Kecil & Latihan Soal Terbimbing';

        return `
          <tr>
            <td><strong>${escapeHtml(h.noAbsen)}</strong></td>
            <td>
              <div style="display:flex; flex-wrap:wrap; align-items:center; gap:6px;">
                <span>${escapeHtml(h.namaMurid)}</span>
                ${buildBadgeSesiUjianProktor(h)}
              </div>
            </td>
            <td><strong style="color:var(--danger);">${h.nilaiAkhir}</strong> (Kurang ${selisih})</td>
            <td>${soalSalah.length > 0 ? soalSalah.join(', ') : '-'}</td>
            <td>${bentukLayanan}</td>
          </tr>`;
      }).join('');

      const pengayaanRows = pengayaanList.map(h => `
        <tr>
          <td><strong>${escapeHtml(h.noAbsen)}</strong></td>
          <td>
            <div style="display:flex; flex-wrap:wrap; align-items:center; gap:6px;">
              <span>${escapeHtml(h.namaMurid)}</span>
              ${buildBadgeSesiUjianProktor(h)}
            </div>
          </td>
          <td><strong style="color:var(--success);">${h.nilaiAkhir}</strong></td>
          <td>Eksplorasi Soal HOTS / Tutor Sebaya bagi Kelompok Remedial</td>
        </tr>
      `).join('');

      document.getElementById('proctorContentContainer').innerHTML = `
        <div class="card" id="tindakLanjutPrintArea">
          <div style="display:flex; flex-wrap:wrap; align-items:center; justify-content:space-between; gap:10px; margin-bottom:14px;">
            <div>
              <h3 style="margin:0; font-size:1.05rem;">Program Tindak Lanjut Asesmen — ${escapeHtml(mapel)}</h3>
              <div style="font-size:0.82rem; color:var(--muted);">Acuan Ketuntasan (KKTP): <strong>${kktp}</strong> • Menampilkan <strong>${hasilSelesai.length}</strong> data hasil</div>
            </div>
            <div style="display:flex; gap:8px; flex-wrap:wrap; align-items:center;" class="no-print">
              ${buildSelectFilterSesiProktor('renderTabTindakLanjut()')}
              <button type="button" class="btn btn-primary btn-sm" onclick="cetakDokumenPdf('tindakLanjutPrintArea', 'PROGRAM TINDAK LANJUT (REMEDIAL & PENGAYAAN) — ${escapeHtml(mapel)}')">🖨 Ekspor PDF Tindak Lanjut</button>
            </div>
          </div>

          <h4 style="margin:8px 0; color:#b91c1c;">1. Kelompok Perbaikan / Remedial (${remedialList.length} Murid)</h4>
          <div class="table-wrap" style="margin-bottom:18px;">
            <table class="data-table">
              <thead>
                <tr>
                  <th>Absen</th>
                  <th>Nama Murid</th>
                  <th>Nilai</th>
                  <th>Butir Soal Belum Tuntas</th>
                  <th>Rekomendasi Bentuk Remedial</th>
                </tr>
              </thead>
              <tbody>${remedialRows || '<tr><td colspan="5" style="text-align:center; color:var(--success);">Seluruh murid telah melampaui KKTP!</td></tr>'}</tbody>
            </table>
          </div>

          <h4 style="margin:8px 0; color:#15803d;">2. Kelompok Pengayaan (${pengayaanList.length} Murid)</h4>
          <div class="table-wrap">
            <table class="data-table">
              <thead>
                <tr>
                  <th>Absen</th>
                  <th>Nama Murid</th>
                  <th>Nilai</th>
                  <th>Rekomendasi Kegiatan Pengayaan</th>
                </tr>
              </thead>
              <tbody>${pengayaanRows || '<tr><td colspan="4" style="text-align:center;">Belum ada murid di kelompok pengayaan.</td></tr>'}</tbody>
            </table>
          </div>
        </div>
      `;
    }

    // =========================================================
    // TAB 7: MANAJEMEN PESERTA & CETAK KARTU LOGIN
    // =========================================================
    function renderTabPeserta() {
      const d = proctorState.data;
      const rowsHtml = (d.muridList || []).map(m => {
        const isAbk = m.isAbk === true || String(m.abk || '').toUpperCase() === 'YA' || String(m.akomodasi || '').toUpperCase().includes('ABK');
        return `
          <tr>
            <td><strong>${escapeHtml(m.noAbsen)}</strong></td>
            <td><code>${escapeHtml(m.username)}</code></td>
            <td><code>${escapeHtml(m.pin)}</code></td>
            <td>
              <strong>${escapeHtml(m.nama)}</strong>
              ${isAbk ? '<span class="badge badge-abk" style="margin-left:6px;" title="Siswa ABK — Fitur Bacakan Soal Aktif">ABK</span>' : ''}
            </td>
            <td>${isAbk ? '<span class="badge badge-abk">ABK (TTS Aktif)</span>' : '<span class="badge" style="background:#f1f5f9;color:#475569;">Reguler</span>'}</td>
            <td style="white-space:nowrap;">
              <button type="button" class="btn btn-outline btn-sm" onclick="bukaModalEditMurid(${m.rowIndex})">✎ Ubah</button>
              <button type="button" class="btn btn-danger btn-sm" onclick="hapusMuridKonfirmasi(${m.rowIndex}, '${escapeJsAttr(m.nama)}')">🗑</button>
            </td>
          </tr>`;
      }).join('');

      document.getElementById('proctorContentContainer').innerHTML = `
        <div class="card">
          <div style="display:flex; flex-wrap:wrap; align-items:center; justify-content:space-between; gap:10px; margin-bottom:14px;">
            <div>
              <h3 style="margin:0; font-size:1.05rem;">Daftar Peserta Ujian &amp; Status Akomodasi ABK</h3>
              <div style="font-size:0.82rem; color:var(--muted);">Total Peserta: <strong>${(d.muridList || []).length}</strong> murid</div>
            </div>
            <div style="display:flex; gap:8px; flex-wrap:wrap;">
              <button type="button" class="btn btn-outline btn-sm" onclick="cetakKartuPesertaPdf()">🖨️ Cetak Kartu Login</button>
              <button type="button" class="btn btn-primary btn-sm" onclick="bukaModalTambahMurid()">+ Tambah Peserta</button>
            </div>
          </div>
          <div class="table-wrap">
            <table class="data-table">
              <thead>
                <tr>
                  <th>Absen</th>
                  <th>Username</th>
                  <th>PIN</th>
                  <th>Nama Lengkap</th>
                  <th>Akomodasi</th>
                  <th>Aksi</th>
                </tr>
              </thead>
              <tbody>${rowsHtml || '<tr><td colspan="6" style="text-align:center;">Belum ada data peserta.</td></tr>'}</tbody>
            </table>
          </div>
        </div>
      `;
    }

    function bukaModalTambahMurid() {
      document.getElementById('modalMuridTitle').textContent = 'Tambah Peserta Ujian';
      document.getElementById('fMuridRowIndex').value = '0';
      document.getElementById('fMuridAbsen').value = '';
      document.getElementById('fMuridUser').value = '';
      document.getElementById('fMuridPin').value = '';
      document.getElementById('fMuridNama').value = '';
      document.getElementById('fMuridIsAbk').checked = false;
      document.getElementById('modalFormMurid').classList.add('open');
    }

    function bukaModalEditMurid(rowIndex) {
      const m = (proctorState.data.muridList || []).find(x => x.rowIndex === rowIndex);
      if (!m) return;
      const isAbk = m.isAbk === true || String(m.abk || '').toUpperCase() === 'YA' || String(m.akomodasi || '').toUpperCase().includes('ABK');
      document.getElementById('modalMuridTitle').textContent = 'Ubah Data Peserta';
      document.getElementById('fMuridRowIndex').value = m.rowIndex;
      document.getElementById('fMuridAbsen').value = m.noAbsen;
      document.getElementById('fMuridUser').value = m.username;
      document.getElementById('fMuridPin').value = m.pin;
      document.getElementById('fMuridNama').value = m.nama;
      document.getElementById('fMuridIsAbk').checked = isAbk;
      document.getElementById('modalFormMurid').classList.add('open');
    }

    function tutupModalFormMurid() {
      document.getElementById('modalFormMurid').classList.remove('open');
    }

    function handleSimpanMurid(e) {
      e.preventDefault();
      const btn = document.getElementById('btnSaveMurid');
      btn.disabled = true;
      btn.textContent = 'Menyimpan...';

      const isAbkChecked = Boolean(document.getElementById('fMuridIsAbk').checked);
      google.script.run
        .withSuccessHandler(res => {
          btn.disabled = false;
          btn.textContent = 'Simpan Peserta';
          tutupModalFormMurid();
          if (res && res.success) muatDataProktor(true);
          else bukaDialogCbt({ type: 'error', title: 'Gagal', message: (res && res.message) || 'Gagal menyimpan data murid.', confirmText: 'Tutup' });
        })
        .withFailureHandler(err => {
          btn.disabled = false;
          btn.textContent = 'Simpan Peserta';
          bukaDialogCbt({ type: 'error', title: 'Gangguan Server', message: err.message, confirmText: 'Tutup' });
        })
        .saveMuridItem({
          rowIndex: Number(document.getElementById('fMuridRowIndex').value || 0),
          noAbsen: document.getElementById('fMuridAbsen').value,
          username: document.getElementById('fMuridUser').value,
          pin: document.getElementById('fMuridPin').value,
          nama: document.getElementById('fMuridNama').value,
          isAbk: isAbkChecked,
          abk: isAbkChecked ? 'YA' : 'TIDAK',
          akomodasi: isAbkChecked ? 'ABK' : 'Reguler'
        });
    }

    function hapusMuridKonfirmasi(rowIndex, nama) {
      bukaDialogCbt({
        type: 'warning',
        title: 'Hapus Peserta ' + nama + '?',
        message: 'Data akun peserta ini akan dihapus dari sheet Daftar_Murid.',
        cancelText: 'Batal',
        confirmText: 'Ya, Hapus',
        onConfirm: () => {
          google.script.run
            .withSuccessHandler(() => muatDataProktor(true))
            .deleteMuridItem(rowIndex);
        }
      });
    }

    function cetakKartuPesertaPdf() {
      const d = proctorState.data;
      const cardsHtml = d.muridList.map(m => `
        <div style="border:1.5px solid #0f172a; border-radius:8px; padding:10px 12px; page-break-inside:avoid;">
          <div style="display:flex; align-items:center; gap:8px; border-bottom:1px solid #94a3b8; padding-bottom:6px; margin-bottom:8px;">
            <img src="${escapeHtml(schoolBranding.logoUrl)}" style="width:30px; height:30px; object-fit:contain;" />
            <div>
              <div style="font-size:9pt; font-weight:800;">KARTU PESERTA CBT — ${escapeHtml(schoolBranding.namaSekolah.toUpperCase())}</div>
              <div style="font-size:7.5pt; color:#475569;">${escapeHtml(d.config.Judul_Ujian || 'Asesmen CBT')}</div>
            </div>
          </div>
          <table style="width:100%; font-size:9pt; border-collapse:collapse;">
            <tr><td style="width:36%; color:#475569;">Nama</td><td>: <strong>${escapeHtml(m.nama)}</strong></td></tr>
            <tr><td style="color:#475569;">No. Absen</td><td>: ${escapeHtml(m.noAbsen)}</td></tr>
            <tr><td style="color:#475569;">Username</td><td>: <strong>${escapeHtml(m.username)}</strong></td></tr>
            <tr><td style="color:#475569;">PIN Login</td><td>: <strong>${escapeHtml(m.pin)}</strong></td></tr>
          </table>
        </div>
      `).join('');

      const printBox = document.getElementById('printOnlyContainer');
      printBox.innerHTML = `
        <div style="display:grid; grid-template-columns:1fr 1fr; gap:10px;">
          ${cardsHtml}
        </div>`;
      setTimeout(() => window.print(), 250);
    }

    // =========================================================
    // TAB 8: PENGATURAN APLIKASI & IDENTITAS SEKOLAH (PENGATURAN_UJIAN)
    // =========================================================
    function renderTabPengaturan() {
      const c = proctorState.data.config;
      pendingBrandingUploads = { logo: null, favicon: null };

      const currentLogo = c.Logo_URL || DEFAULT_LOGO_URL;
      const currentFavicon = c.Favicon_URL || currentLogo;

      document.getElementById('proctorContentContainer').innerHTML = `
        <div class="card" style="max-width:740px;">
          <h3 style="margin:0 0 6px; font-size:1.05rem;">Pengaturan Aplikasi &amp; Identitas Sekolah</h3>
          <p style="margin:0 0 16px; font-size:0.84rem; color:var(--muted);">
            Perubahan disimpan langsung ke tab <code>Pengaturan_Ujian</code> di Google Sheets. Pengaturan Token Ujian dikelola melalui tab <strong>Kontrol &amp; Pantau Ujian</strong>.
          </p>

          <form onsubmit="handleSimpanPengaturan(event)">
            <div style="background:#f8fafc; border:1px solid #e2e8f0; border-radius:12px; padding:14px; margin-bottom:16px;">
              <div style="font-weight:800; font-size:0.92rem; color:var(--primary-dark); margin-bottom:10px;">🏫 Identitas &amp; Tampilan Sekolah</div>

              <div class="grid-2">
                <div class="form-group">
                  <label>Nama Sekolah *</label>
                  <input type="text" id="cfgNamaSekolah" class="form-control" value="${escapeHtml(c.Nama_Sekolah || 'SD 3 Jojo')}" placeholder="Contoh: SD 3 Jojo" required />
                </div>
                <div class="form-group">
                  <label>Alamat Sekolah (Sub-header &amp; Kop Cetak)</label>
                  <input type="text" id="cfgAlamatSekolah" class="form-control" value="${escapeHtml(c.Alamat_Sekolah || '')}" placeholder="Contoh: JOJO RT 1 RW 4 • KEC. MEJOBO • KAB. KUDUS" />
                </div>
              </div>

              <div class="grid-2" style="margin-top:4px;">
                <div class="form-group" style="margin-bottom:0;">
                  <label>Logo Sekolah (Unggah Gambar Lokal)</label>
                  <div style="display:flex; align-items:center; gap:10px; background:#fff; border:1.5px dashed #cbd5e1; border-radius:10px; padding:10px;">
                    <img id="previewLogoSekolah" src="${escapeHtml(currentLogo)}" alt="Pratinjau Logo" style="width:52px; height:52px; object-fit:contain; border-radius:8px; background:#f1f5f9; flex-shrink:0;" />
                    <div style="min-width:0; flex:1;">
                      <input type="file" id="fileLogoSekolah" accept="image/*" style="font-size:0.78rem; width:100%;" onchange="handleFileBrandingChange(event, 'logo')" />
                      <div style="display:flex; align-items:center; justify-content:space-between; margin-top:6px;">
                        <span id="statusLogoUpload" style="font-size:0.74rem; color:var(--muted);">PNG/JPG/WebP</span>
                        <button type="button" class="btn btn-outline btn-sm" style="padding:3px 8px; font-size:0.74rem;" onclick="resetBrandingImage('logo')">↺ Bawaan</button>
                      </div>
                    </div>
                  </div>
                  <input type="hidden" id="cfgLogoUrl" value="${escapeHtml(currentLogo)}" />
                </div>

                <div class="form-group" style="margin-bottom:0;">
                  <label>Favicon Tab Browser (Unggah Gambar Lokal)</label>
                  <div style="display:flex; align-items:center; gap:10px; background:#fff; border:1.5px dashed #cbd5e1; border-radius:10px; padding:10px;">
                    <img id="previewFaviconTab" src="${escapeHtml(currentFavicon)}" alt="Pratinjau Favicon" style="width:52px; height:52px; object-fit:contain; border-radius:8px; background:#f1f5f9; flex-shrink:0;" />
                    <div style="min-width:0; flex:1;">
                      <input type="file" id="fileFaviconTab" accept="image/*" style="font-size:0.78rem; width:100%;" onchange="handleFileBrandingChange(event, 'favicon')" />
                      <div style="display:flex; align-items:center; justify-content:space-between; margin-top:6px;">
                        <span id="statusFaviconUpload" style="font-size:0.74rem; color:var(--muted);">Ikon tab browser</span>
                        <button type="button" class="btn btn-outline btn-sm" style="padding:3px 8px; font-size:0.74rem;" onclick="resetBrandingImage('favicon')">↺ Ikuti Logo</button>
                      </div>
                    </div>
                  </div>
                  <input type="hidden" id="cfgFaviconUrl" value="${escapeHtml(c.Favicon_URL || '')}" />
                </div>
              </div>
            </div>

            <div class="form-group">
              <label>Judul Ujian *</label>
              <input type="text" id="cfgJudulUjian" class="form-control" value="${escapeHtml(c.Judul_Ujian || '')}" required />
            </div>

            <div class="grid-2">
              <div class="form-group">
                <label>Kelas / Fase</label>
                <input type="text" id="cfgKelasFase" class="form-control" value="${escapeHtml(c.Kelas_Fase || '')}" placeholder="Contoh: Kelas VI / Fase C" />
              </div>
              <div class="form-group">
                <label>Tahun Ajaran</label>
                <input type="text" id="cfgTahunAjaran" class="form-control" value="${escapeHtml(c.Tahun_Ajaran || '2026/2027')}" placeholder="Contoh: 2026/2027" />
              </div>
            </div>

            <div class="grid-2">
              <div class="form-group">
                <label>Mapel Aktif (Dropdown / Override Manual)</label>
                <select id="cfgMapelAktif" class="form-control">
                  <option value="SEMUA" ${String(c.Mapel_Aktif || 'SEMUA').toUpperCase() === 'SEMUA' ? 'selected' : ''}>SEMUA (Tampilkan Semua Mapel Tersedia)</option>
                  ${(proctorState.data.mapelList || []).map(m =>
                    `<option value="${escapeHtml(m)}" ${String(c.Mapel_Aktif || '').trim().toLowerCase() === m.toLowerCase() ? 'selected' : ''}>${escapeHtml(m)}</option>`
                  ).join('')}
                  ${(c.Mapel_Aktif && String(c.Mapel_Aktif).toUpperCase() !== 'SEMUA' &&
                    !(proctorState.data.mapelList || []).some(m => m.toLowerCase() === String(c.Mapel_Aktif).trim().toLowerCase()))
                    ? `<option value="${escapeHtml(c.Mapel_Aktif)}" selected>${escapeHtml(c.Mapel_Aktif)} (Jadwal Aktif)</option>`
                    : ''}
                </select>
                <div style="font-size:0.75rem; color:var(--muted); margin-top:4px;">
                  ${String(c.Mode_Override_Mapel || 'TIDAK').toUpperCase() === 'YA' && String(c.Sinkron_Jadwal_Otomatis || 'YA').toUpperCase() === 'YA'
                    ? '⚠️ Override manual aktif. <a href="javascript:void(0)" onclick="resetOverrideJadwal()" style="color:var(--primary); font-weight:700;">Kembalikan ke jadwal otomatis</a>'
                    : 'Dapat diubah manual kapan saja untuk troubleshooting meski sinkron jadwal otomatis aktif.'}
                </div>
              </div>
              <div class="form-group">
                <label>Izinkan Kirim Ulang (YA / TIDAK)</label>
                <select id="cfgIzinkanUlang" class="form-control">
                  <option value="TIDAK" ${String(c.Izinkan_Kirim_Ulang).toUpperCase() !== 'YA' ? 'selected' : ''}>TIDAK (1x Ujian Saja)</option>
                  <option value="YA" ${String(c.Izinkan_Kirim_Ulang).toUpperCase() === 'YA' ? 'selected' : ''}>YA (Boleh Ujian Ulang)</option>
                </select>
              </div>
            </div>

            <div class="grid-2">
              <div class="form-group">
                <label>Alokasi Waktu (Menit)</label>
                <input type="number" id="cfgWaktuMenit" class="form-control" min="5" max="300" value="${Number(c.Waktu_Menit || 90)}" required />
              </div>
              <div class="form-group">
                <label>Nilai KKTP (Batas Ketuntasan)</label>
                <input type="number" id="cfgKktp" class="form-control" min="1" max="100" value="${Number(c.KKTP || 76)}" required />
              </div>
            </div>

            <div class="grid-2">
              <div class="form-group">
                <label>PIN Guru (Untuk Keluar Paksa Sesi)</label>
                <div class="pin-input-wrap">
                  <input type="password" id="cfgPinGuru" class="form-control" value="${escapeHtml(c.PIN_Guru || '199402')}" required />
                  <button type="button" class="btn-toggle-pin" onclick="togglePinVisibility('cfgPinGuru', this)" title="Tampilkan / Sembunyikan PIN Guru" aria-label="Tampilkan atau sembunyikan PIN Guru">
                    <svg width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z"></path><circle cx="12" cy="12" r="3"></circle></svg>
                  </button>
                </div>
              </div>

              <div class="form-group">
                <label for="cfgGeminiApiKey">Gemini API Key (Koreksi Otomatis Isian &amp; Uraian)</label>
                <div class="pin-input-wrap">
                  <input type="password" id="cfgGeminiApiKey" class="form-control" value="${escapeHtml(c.Gemini_API_Key || '')}" placeholder="AIzaSy..." autocomplete="off" />
                  <button type="button" class="btn-toggle-pin" onclick="togglePinVisibility('cfgGeminiApiKey', this)" title="Tampilkan / Sembunyikan Gemini API Key" aria-label="Tampilkan atau sembunyikan Gemini API Key">
                    <svg width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z"></path><circle cx="12" cy="12" r="3"></circle></svg>
                  </button>
                </div>
                <div style="font-size:0.75rem; color:var(--muted); margin-top:4px;">
                  Jika kosong, jawaban Isian/Uraian disimpan dengan status <code>PENDING_AI</code>.
                </div>
              </div>
            </div>

            <div class="form-group">
              <label for="cfgGeminiModel">Model Gemini API (Optimasi Paket Gratis / Free Tier)</label>
              <select id="cfgGeminiModel" class="form-control">
                <option value="gemini-3.5-flash-lite" ${(c.Gemini_Model !== 'gemini-3.8-flash' && c.Gemini_Model !== 'gemini-4-hydrogen') ? 'selected' : ''}>gemini-3.5-flash-lite (Rekomendasi Paket Gratis - Kuota Besar &amp; Cepat)</option>
                <option value="gemini-3.8-flash" ${c.Gemini_Model === 'gemini-3.8-flash' ? 'selected' : ''}>gemini-3.8-flash (Penalaran Lebih Tinggi - Kuota Gratis Terbatas)</option>
                <option value="gemini-4-hydrogen" ${c.Gemini_Model === 'gemini-4-hydrogen' ? 'selected' : ''}>gemini-4-hydrogen (Model Terbaru)</option>
              </select>
              <div style="font-size:0.75rem; color:var(--muted); margin-top:4px;">
                Seluruh jawaban Isian &amp; Uraian milik 1 murid digabung dalam <strong>1 kali panggilan API</strong> untuk menghemat kuota harian (RPD).
              </div>
            </div>

            <button type="submit" class="btn btn-primary" id="btnSaveConfig">💾 Simpan Pengaturan</button>
          </form>
        </div>
      `;
    }

    function handleFileBrandingChange(event, tipe) {
      const file = event.target && event.target.files && event.target.files[0];
      if (!file) return;

      if (!file.type.startsWith('image/')) {
        bukaDialogCbt({
          type: 'error',
          title: 'Format Tidak Didukung',
          message: 'Silakan pilih file gambar (PNG, JPG, WebP, atau ICO).',
          confirmText: 'Tutup'
        });
        return;
      }

      const reader = new FileReader();
      reader.onload = function(ev) {
        const img = new Image();
        img.onload = function() {
          const maxDim = tipe === 'logo' ? 240 : 64;
          let w = img.width || maxDim;
          let h = img.height || maxDim;
          if (w > maxDim || h > maxDim) {
            if (w >= h) {
              h = Math.round((h * maxDim) / w);
              w = maxDim;
            } else {
              w = Math.round((w * maxDim) / h);
              h = maxDim;
            }
          }

          const canvas = document.createElement('canvas');
          canvas.width = w;
          canvas.height = h;
          const ctx = canvas.getContext('2d');
          ctx.drawImage(img, 0, 0, w, h);

          const optimizedDataUrl = canvas.toDataURL('image/png');
          pendingBrandingUploads[tipe] = {
            tipe: tipe,
            fileName: file.name,
            dataUrl: optimizedDataUrl
          };

          if (tipe === 'logo') {
            document.getElementById('previewLogoSekolah').src = optimizedDataUrl;
            document.getElementById('cfgLogoUrl').value = optimizedDataUrl;
            document.getElementById('statusLogoUpload').textContent = '✓ Siap disimpan (' + file.name + ')';
            document.getElementById('hudLogoImg').src = optimizedDataUrl;
          } else {
            document.getElementById('previewFaviconTab').src = optimizedDataUrl;
            document.getElementById('cfgFaviconUrl').value = optimizedDataUrl;
            document.getElementById('statusFaviconUpload').textContent = '✓ Siap disimpan (' + file.name + ')';
            const favEl = document.getElementById('appFavicon');
            if (favEl) favEl.href = optimizedDataUrl;
          }
        };
        img.src = ev.target.result;
      };
      reader.readAsDataURL(file);
    }

    function resetBrandingImage(tipe) {
      pendingBrandingUploads[tipe] = null;
      if (tipe === 'logo') {
        document.getElementById('fileLogoSekolah').value = '';
        document.getElementById('previewLogoSekolah').src = DEFAULT_LOGO_URL;
        document.getElementById('cfgLogoUrl').value = DEFAULT_LOGO_URL;
        document.getElementById('statusLogoUpload').textContent = 'Dikembalikan ke logo bawaan';
      } else {
        const logoSaatIni = document.getElementById('cfgLogoUrl').value || DEFAULT_LOGO_URL;
        document.getElementById('fileFaviconTab').value = '';
        document.getElementById('previewFaviconTab').src = logoSaatIni;
        document.getElementById('cfgFaviconUrl').value = '';
        document.getElementById('statusFaviconUpload').textContent = 'Mengikuti logo sekolah';
      }
    }

    function uploadBrandingFileAsync(fileObj) {
      return new Promise(resolve => {
        if (!fileObj) {
          resolve(null);
          return;
        }
        google.script.run
          .withSuccessHandler(res => {
            if (res && res.success && res.url) resolve(res.url);
            else resolve(fileObj.dataUrl);
          })
          .withFailureHandler(() => {
            resolve(fileObj.dataUrl);
          })
          .uploadBrandingImage(fileObj);
      });
    }

    async function handleSimpanPengaturan(e) {
      e.preventDefault();
      const btn = document.getElementById('btnSaveConfig');
      btn.disabled = true;
      btn.textContent = 'Mengunggah & Menyimpan...';

      let finalLogoUrl = document.getElementById('cfgLogoUrl').value;
      let finalFaviconUrl = document.getElementById('cfgFaviconUrl').value;

      if (pendingBrandingUploads.logo) {
        finalLogoUrl = await uploadBrandingFileAsync(pendingBrandingUploads.logo);
      }
      if (pendingBrandingUploads.favicon) {
        finalFaviconUrl = await uploadBrandingFileAsync(pendingBrandingUploads.favicon);
      }

      const payloadConfig = {
        Nama_Sekolah: document.getElementById('cfgNamaSekolah').value.trim(),
        Alamat_Sekolah: document.getElementById('cfgAlamatSekolah').value.trim(),
        Logo_URL: finalLogoUrl,
        Favicon_URL: finalFaviconUrl,
        Judul_Ujian: document.getElementById('cfgJudulUjian').value.trim(),
        Kelas_Fase: document.getElementById('cfgKelasFase').value.trim(),
        Tahun_Ajaran: document.getElementById('cfgTahunAjaran').value.trim(),
        Mapel_Aktif: document.getElementById('cfgMapelAktif').value.trim(),
        Waktu_Menit: Number(document.getElementById('cfgWaktuMenit').value),
        KKTP: Number(document.getElementById('cfgKktp').value),
        Izinkan_Kirim_Ulang: document.getElementById('cfgIzinkanUlang').value,
        PIN_Guru: document.getElementById('cfgPinGuru').value.trim(),
        Gemini_API_Key: document.getElementById('cfgGeminiApiKey').value.trim(),
        Gemini_Model: document.getElementById('cfgGeminiModel').value.trim()
      };

      google.script.run
        .withSuccessHandler(res => {
          btn.disabled = false;
          btn.textContent = '💾 Simpan Pengaturan';
          if (res && res.success) {
            pendingBrandingUploads = { logo: null, favicon: null };
            applySchoolBranding(payloadConfig);
            muatDataProktor(true);
          } else {
            bukaDialogCbt({ type: 'error', title: 'Gagal Menyimpan', message: (res && res.message) || 'Terjadi kesalahan.', confirmText: 'Tutup' });
          }
        })
        .withFailureHandler(err => {
          btn.disabled = false;
          btn.textContent = '💾 Simpan Pengaturan';
          bukaDialogCbt({ type: 'error', title: 'Gangguan Server', message: err.message, confirmText: 'Tutup' });
        })
        .saveProctorConfig(payloadConfig);
    }

    // =========================================================
    // UTILITAS EKSPOR / CETAK PDF BER-KOP RESMI SEKOLAH
    // =========================================================
    function cetakDokumenPdf(elementId, customTitle) {
      const srcEl = document.getElementById(elementId);
      if (!srcEl) return;
      const printBox = document.getElementById('printOnlyContainer');

      const hasKop = srcEl.querySelector('.kop-cetak') !== null;
      const kopHtml = hasKop ? '' : `
        <div class="kop-cetak">
          <img src="${escapeHtml(schoolBranding.logoUrl)}" alt="Logo ${escapeHtml(schoolBranding.namaSekolah)}" />
          <div>
            ${schoolBranding.alamatSekolah ? `<div style="font-size:0.82rem; font-weight:700;">${escapeHtml(schoolBranding.alamatSekolah)}</div>` : ''}
            <div style="font-size:1.15rem; font-weight:800;">${escapeHtml(schoolBranding.namaSekolah.toUpperCase())}</div>
            <div style="font-size:0.85rem; font-weight:700; color:#0f4c81;">${escapeHtml(customTitle || 'LAPORAN ASESMEN CBT')}</div>
          </div>
        </div>`;

      const segsAlamat = (schoolBranding.alamatSekolah || '').split(/[•,]/).map(s => s.trim()).filter(Boolean);
      let lokasiTtd = segsAlamat.length > 0 ? segsAlamat[0].replace(/\b(RT|RW)\s*\d+/gi, '').trim() : '';
      if (/^(jl\.?|jalan)\b/i.test(lokasiTtd) && segsAlamat.length > 1) {
        lokasiTtd = segsAlamat[segsAlamat.length - 1];
      }
      if (lokasiTtd && lokasiTtd === lokasiTtd.toUpperCase()) {
        lokasiTtd = lokasiTtd.toLowerCase().replace(/\b\w/g, ch => ch.toUpperCase());
      }
      if (!lokasiTtd) lokasiTtd = schoolBranding.namaSekolah;

      const ttdHtml = `
        <div style="display:flex; justify-content:space-between; margin-top:28px; font-size:0.88rem; page-break-inside:avoid;">
          <div>
            Mengetahui,<br>Kepala ${escapeHtml(schoolBranding.namaSekolah)}
            <br><br><br><br>
            <strong>__________________________</strong>
          </div>
          <div>
            ${escapeHtml(lokasiTtd)}, ${new Date().toLocaleDateString('id-ID', { day: 'numeric', month: 'long', year: 'numeric' })}<br>
            Guru Kelas / Proktor Asesmen
            <br><br><br><br>
            <strong>${escapeHtml((proctorState.proctor && proctorState.proctor.nama) || '__________________________')}</strong>
          </div>
        </div>`;

      printBox.innerHTML = kopHtml + srcEl.innerHTML + ttdHtml;
      setTimeout(() => window.print(), 250);
    }

    // =========================================================
    // TAHAP 3: JAM BERJALAN, RUNNING TEXT JADWAL & PERINGATAN 15 MENIT
    // =========================================================
    function mulaiJamHeaderDanTicker() {
      clearInterval(liveClockInterval);
      updateJamHeaderDanTicker();
      liveClockInterval = setInterval(updateJamHeaderDanTicker, 1000);
    }

    function parseJamKeDetik(hmStr) {
      if (!hmStr) return null;
      const parts = String(hmStr).trim().split(':');
      if (parts.length < 2) return null;
      const h = Number(parts[0]);
      const m = Number(parts[1]);
      if (isNaN(h) || isNaN(m)) return null;
      return (h * 3600) + (m * 60);
    }

    function updateJamHeaderDanTicker() {
      const now = new Date(Date.now() + serverClockOffsetMs);
      const dateEl = document.getElementById('hudDateDisplay');
      const timeEl = document.getElementById('hudTimeDisplay');

      if (dateEl) {
        dateEl.textContent = now.toLocaleDateString('id-ID', {
          weekday: 'long',
          day: 'numeric',
          month: 'long',
          year: 'numeric'
        });
      }
      if (timeEl) {
        const hh = String(now.getHours()).padStart(2, '0');
        const mm = String(now.getMinutes()).padStart(2, '0');
        const ss = String(now.getSeconds()).padStart(2, '0');
        timeEl.textContent = hh + ':' + mm + ':' + ss + ' WIB';
      }

      const tickerBar = document.getElementById('hudTickerBar');
      const tickerBadge = document.getElementById('hudTickerBadge');
      const tickerText = document.getElementById('hudTickerText');
      if (!tickerBar || !tickerBadge || !tickerText) return;

      const list = Array.isArray(jadwalHariIniList) ? jadwalHariIniList : [];
      const nowSec = (now.getHours() * 3600) + (now.getMinutes() * 60) + now.getSeconds();

      const warningsPreStart = [];
      const warningsPreEnd = [];
      const jadwalSummary = [];

      list.forEach((item, idx) => {
        const labelSesi = item.keterangan ? item.keterangan : ('Sesi ' + (idx + 1));
        const waktuLabel = (item.jamMulai || item.jamSelesai)
          ? ((item.jamMulai || '00:00') + '–' + (item.jamSelesai || '23:59') + ' WIB')
          : 'Seharian';
        jadwalSummary.push(labelSesi + ': ' + item.mapel + ' (' + waktuLabel + ')');

        const startSec = parseJamKeDetik(item.jamMulai);
        const endSec = parseJamKeDetik(item.jamSelesai);

        // Peringatan 15 menit sebelum sesi dimulai
        if (startSec !== null) {
          const diffStart = startSec - nowSec;
          if (diffStart > 0 && diffStart <= 15 * 60) {
            const sisaMenit = Math.ceil(diffStart / 60);
            warningsPreStart.push(
              '⚠️ PERINGATAN MULAI SESI: ' + labelSesi + ' (' + item.mapel + ') akan dimulai dalam ' +
              sisaMenit + ' menit lagi (Pukul ' + item.jamMulai + ' WIB). Harap peserta bersiap!'
            );
          }
        }

        // Peringatan 15 menit sebelum sesi berakhir
        if (endSec !== null) {
          const sudahMulai = (startSec === null) || (nowSec >= startSec);
          const diffEnd = endSec - nowSec;
          if (sudahMulai && diffEnd > 0 && diffEnd <= 15 * 60) {
            const sisaMenit = Math.ceil(diffEnd / 60);
            warningsPreEnd.push(
              '🚨 PERINGATAN AKHIR SESI: ' + labelSesi + ' (' + item.mapel + ') akan berakhir dalam ' +
              sisaMenit + ' menit lagi (Pukul ' + item.jamSelesai + ' WIB). Segera periksa & kumpulkan jawaban!'
            );
          }
        }
      });

      let modeClass = '';
      let badgeLabel = '📅 JADWAL HARI INI';
      const segmenTeks = [];

      if (warningsPreEnd.length > 0) {
        modeClass = 'ticker-danger';
        badgeLabel = '🚨 SEGERA BERAKHIR';
        segmenTeks.push(...warningsPreEnd);
      } else if (warningsPreStart.length > 0) {
        modeClass = 'ticker-warn';
        badgeLabel = '⚠️ PERSIAPAN SESI';
        segmenTeks.push(...warningsPreStart);
      }

      if (jadwalSummary.length > 0) {
        segmenTeks.push('📅 Jadwal Asesmen Hari Ini: ' + jadwalSummary.join('   •   '));
      } else {
        segmenTeks.push(
          'Portal Asesmen CBT ' + schoolBranding.namaSekolah +
          ' • Pastikan koneksi internet stabil dan periksa kartu peserta sebelum masuk.'
        );
      }

      const finalMsg = segmenTeks.join('     |     ');
      const sig = modeClass + '::' + badgeLabel + '::' + finalMsg;
      if (sig !== lastTickerSignature) {
        lastTickerSignature = sig;
        tickerBar.className = 'hud-ticker-bar' + (modeClass ? ' ' + modeClass : '');
        tickerBadge.textContent = badgeLabel;
        tickerText.textContent = finalMsg;
      }
    }

    // =========================================================
    // TAHAP 3: AUTO-REFRESH LIVE STATS PENGERJAAN SISWA (PROKTOR)
    // =========================================================
    function mulaiAutoRefreshProktor() {
      clearInterval(proctorAutoRefreshInterval);
      proctorAutoRefreshInterval = setInterval(() => {
        if (appState.phase !== 'PROCTOR') {
          clearInterval(proctorAutoRefreshInterval);
          return;
        }
        if (document.hidden) return;

        // Jangan mengganggu saat proktor sedang membuka modal (termasuk modal kirim pesan) atau mengetik input
        const modalPesan = document.getElementById('modalKirimPesanPengawas');
        const adaModalTerbuka = document.querySelector('.modal-backdrop.open') !== null ||
          Boolean(modalPesan && modalPesan.classList.contains('open'));
        const activeTag = document.activeElement ? document.activeElement.tagName : '';
        const sedangMengetik = ['INPUT', 'TEXTAREA', 'SELECT'].includes(activeTag) &&
          document.getElementById('proctorContentContainer') &&
          document.getElementById('proctorContentContainer').contains(document.activeElement);

        if (adaModalTerbuka || sedangMengetik) return;
        muatDataProktor(false, true);
      }, 15000);
    }

    // =========================================================
    // TAHAP 3: AUTO-FULLSCREEN SISWA & TOMBOL PEMICU CADANGAN
    // =========================================================
    function isDocumentFullscreen() {
      return Boolean(
        document.fullscreenElement ||
        document.webkitFullscreenElement ||
        document.msFullscreenElement
      );
    }

    function masukFullscreenSiswa(showAlertOnBlock) {
      if (isDocumentFullscreen()) {
        updateFullscreenUiState();
        return;
      }
      const el = document.documentElement;
      const reqFn = el.requestFullscreen || el.webkitRequestFullscreen || el.msRequestFullscreen;
      if (!reqFn) {
        updateFullscreenUiState();
        return;
      }
      try {
        const promise = reqFn.call(el);
        if (promise && typeof promise.then === 'function') {
          promise
            .then(() => updateFullscreenUiState())
            .catch(() => {
              updateFullscreenUiState();
              if (showAlertOnBlock) {
                bukaDialogCbt({
                  type: 'warning',
                  title: 'Mode Layar Penuh Dibatasi',
                  message: 'Perangkat atau browser Anda membatasi mode layar penuh otomatis. Silakan lanjutkan mengerjakan ujian dengan tenang.',
                  confirmText: 'Mengerti'
                });
              }
            });
        } else {
          setTimeout(updateFullscreenUiState, 150);
        }
      } catch (e) {
        updateFullscreenUiState();
      }
    }

    function keluarFullscreenSiswa() {
      if (!isDocumentFullscreen()) return;
      const exitFn = document.exitFullscreen || document.webkitExitFullscreen || document.msExitFullscreen;
      if (exitFn) {
        try { exitFn.call(document); } catch (e) {}
      }
    }

    function toggleFullscreenSiswa() {
      if (isDocumentFullscreen()) {
        keluarFullscreenSiswa();
      } else {
        masukFullscreenSiswa(true);
      }
    }

    let hasEnteredFullscreenOnce = false;
    let needsFullscreenResumeOverlay = false;

    function tampilkanOverlayPemulihanFullscreen() {
      const overlay = document.getElementById('fullscreenResumeOverlay');
      const infoEl = document.getElementById('fsResumeStudentInfo');
      if (infoEl && appState.student && appState.exam) {
        infoEl.textContent = appState.student.nama + ' • ' + appState.exam.mapel;
      }
      if (overlay) overlay.classList.add('open');
      updateFullscreenUiState();
    }

    function lanjutkanUjianDariOverlayFullscreen() {
      needsFullscreenResumeOverlay = false;
      const overlay = document.getElementById('fullscreenResumeOverlay');
      if (overlay) overlay.classList.remove('open');

      // Wajib dipanggil langsung di dalam event klik user agar diizinkan browser
      masukFullscreenSiswa(false);
      updateFullscreenUiState();
    }

    function setupFullscreenListeners() {
      ['fullscreenchange', 'webkitfullscreenchange', 'msfullscreenchange'].forEach(evtName => {
        document.addEventListener(evtName, () => {
          const isFs = isDocumentFullscreen();
          if (isFs) {
            hasEnteredFullscreenOnce = true;
            needsFullscreenResumeOverlay = false;
            const resumeOv = document.getElementById('fullscreenResumeOverlay');
            if (resumeOv) resumeOv.classList.remove('open');
          }
          updateFullscreenUiState();

          const resumeOverlayOpen = document.getElementById('fullscreenResumeOverlay') &&
            document.getElementById('fullscreenResumeOverlay').classList.contains('open');

          if (!isRefreshingApp && !resumeOverlayOpen && appState.phase === 'IN_PROGRESS' && !isFs) {
            const modalOpen = document.getElementById('modalKeluarPaksa').classList.contains('open');
            if (!modalOpen) {
              bukaModalKeluarPaksa('fullscreen');
            }
          }
        });
      });
    }

    function updateFullscreenUiState() {
      const isFs = isDocumentFullscreen();
      const banner = document.getElementById('fullscreenFallbackBanner');
      const btn = document.getElementById('btnToggleFullscreen');
      const resumeOverlayOpen = document.getElementById('fullscreenResumeOverlay') &&
        document.getElementById('fullscreenResumeOverlay').classList.contains('open');

      if (banner) {
        banner.style.display = (appState.phase === 'IN_PROGRESS' && !isFs && !resumeOverlayOpen) ? 'flex' : 'none';
      }
      if (btn) {
        btn.textContent = isFs ? '⛶ Keluar Layar Penuh' : '⛶ Layar Penuh';
      }
    }

    // =========================================================
    // FORMAT TANGGAL INDONESIA (HARI, TANGGAL BULAN TAHUN)
    // =========================================================
    function formatTanggalIndonesia(dateInput, includeWeekday) {
      if (!dateInput) return '-';
      let d = null;
      if (dateInput instanceof Date) {
        d = dateInput;
      } else {
        const str = String(dateInput).trim();
        const ymdMatch = str.match(/^(\d{4})-(\d{2})-(\d{2})/);
        if (ymdMatch) {
          d = new Date(Number(ymdMatch[1]), Number(ymdMatch[2]) - 1, Number(ymdMatch[3]));
        } else {
          const parsed = new Date(str);
          if (!isNaN(parsed.getTime())) d = parsed;
        }
      }
      if (!d || isNaN(d.getTime())) return String(dateInput);

      const opts = { day: 'numeric', month: 'long', year: 'numeric' };
      if (includeWeekday !== false) opts.weekday = 'long';
      return d.toLocaleDateString('id-ID', opts);
    }

    function formatTanggalWaktuIndonesia(dateObj) {
      const d = dateObj instanceof Date ? dateObj : new Date();
      const tgl = formatTanggalIndonesia(d, true);
      const hh = String(d.getHours()).padStart(2, '0');
      const mm = String(d.getMinutes()).padStart(2, '0');
      return tgl + ' • ' + hh + ':' + mm + ' WIB';
    }

    function formatTimestampIndonesia(tsStr) {
      if (!tsStr) return '-';
      const m = String(tsStr).trim().match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})(?:\s+(\d{1,2}:\d{2}))?/);
      if (m) {
        const d = new Date(Number(m[3]), Number(m[2]) - 1, Number(m[1]));
        const tgl = formatTanggalIndonesia(d, true);
        return m[4] ? (tgl + ' • ' + m[4] + ' WIB') : tgl;
      }
      return String(tsStr);
    }

    // =========================================================
    // TOMBOL INTIP (SHOW / HIDE) PIN
    // =========================================================
    function togglePinVisibility(inputId, btnEl) {
      const inp = document.getElementById(inputId);
      if (!inp) return;
      const isHidden = inp.type === 'password';
      inp.type = isHidden ? 'text' : 'password';

      if (btnEl) {
        btnEl.innerHTML = isHidden
          ? '<svg width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M17.94 17.94A10.07 10.07 0 0 1 12 20c-7 0-11-8-11-8a18.45 18.45 0 0 1 5.06-5.94M9.9 4.24A9.12 9.12 0 0 1 12 4c7 0 11 8 11 8a18.5 18.5 0 0 1-2.16 3.19m-6.72-1.07a3 3 0 1 1-4.24-4.24"></path><line x1="1" y1="1" x2="23" y2="23"></line></svg>'
          : '<svg width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z"></path><circle cx="12" cy="12" r="3"></circle></svg>';
      }
    }

    // =========================================================
    // INDIKATOR BATERAI & STATUS KONEKSI REAL-TIME
    // =========================================================
    function initHardwareAndNetworkTelemetry() {
      updateNetworkTelemetry();
      const conn = navigator.connection || navigator.mozConnection || navigator.webkitConnection;
      if (conn && typeof conn.addEventListener === 'function') {
        conn.addEventListener('change', updateNetworkTelemetry);
      }

      const batPill = document.getElementById('hudBatteryPill');
      if (batPill && 'getBattery' in navigator && typeof navigator.getBattery === 'function') {
        navigator.getBattery()
          .then(battery => {
            if (!battery) return;
            batPill.style.display = 'inline-flex';
            updateBatteryTelemetry(battery);
            battery.addEventListener('levelchange', () => updateBatteryTelemetry(battery));
            battery.addEventListener('chargingchange', () => updateBatteryTelemetry(battery));
          })
          .catch(() => {
            batPill.style.display = 'none';
          });
      }
    }

    function updateNetworkTelemetry() {
      const netPill = document.getElementById('hudNetworkPill');
      if (!netPill) return;

      if (!navigator.onLine) {
        netPill.className = 'hud-status-pill net-offline';
        netPill.textContent = '📵 Offline';
        netPill.title = 'Koneksi internet terputus';
        return;
      }

      netPill.className = 'hud-status-pill';
      const conn = navigator.connection || navigator.mozConnection || navigator.webkitConnection;
      const details = [];

      if (conn) {
        if (conn.type && conn.type !== 'unknown') {
          const typeMap = { wifi: 'WiFi', cellular: 'Seluler', ethernet: 'LAN', bluetooth: 'BT' };
          details.push(typeMap[conn.type] || conn.type.toUpperCase());
        }
        if (conn.effectiveType) {
          details.push(String(conn.effectiveType).toUpperCase());
        }
      }

      netPill.textContent = details.length > 0
        ? ('📶 Online • ' + details.join(' '))
        : '📶 Online';
      netPill.title = 'Koneksi internet aktif' + (details.length > 0 ? ' (' + details.join(' ') + ')' : '');
    }

    function updateBatteryTelemetry(battery) {
      const batPill = document.getElementById('hudBatteryPill');
      if (!batPill || !battery) return;

      const pct = Math.round((Number(battery.level) || 0) * 100);
      const isCharging = Boolean(battery.charging);

      batPill.className = 'hud-status-pill';
      if (isCharging) {
        batPill.classList.add('bat-charging');
        batPill.textContent = '⚡ ' + pct + '%';
        batPill.title = 'Baterai sedang diisi (' + pct + '%)';
      } else if (pct <= 20) {
        batPill.classList.add('bat-low');
        batPill.textContent = '🪫 ' + pct + '%';
        batPill.title = 'Daya baterai lemah (' + pct + '%)';
      } else {
        batPill.textContent = '🔋 ' + pct + '%';
        batPill.title = 'Sisa daya baterai (' + pct + '%)';
      }
    }

    // =========================================================
    // MUAT ULANG (REFRESH) HALAMAN AMAN UNTUK IFRAME GAS
    // =========================================================
    function simpanDraftCepatSebelumRefresh() {
      return new Promise(resolve => {
        if (appState.phase !== 'IN_PROGRESS' || !appState.student || !appState.exam) {
          resolve();
          return;
        }

        clearTimeout(cloudDebounceTimer);
        simpanLokal();

        if (!navigator.onLine || typeof google === 'undefined' || !google.script) {
          resolve();
          return;
        }

        const durasiTerpakai = Math.max(1, Math.round((appState.totalDetik - appState.sisaDetik) / 60));
        const payload = {
          mapel: appState.exam.mapel,
          agenda: appState.exam.agenda,
          noAbsen: appState.student.noAbsen,
          username: appState.student.username,
          namaMurid: appState.student.nama,
          durasiMenit: durasiTerpakai,
          pindahTab: appState.pindahTab || 0,
          jawaban: appState.answers
        };

        let selesai = false;
        const t = setTimeout(() => {
          if (!selesai) { selesai = true; resolve(); }
        }, 2800);

        google.script.run
          .withSuccessHandler(() => {
            if (!selesai) { selesai = true; clearTimeout(t); resolve(); }
          })
          .withFailureHandler(() => {
            if (!selesai) { selesai = true; clearTimeout(t); resolve(); }
          })
          .simpanDraftJawaban(payload);
      });
    }

    function ambilUrlWebAppGas() {
      // Pada hosting GitHub Pages, muat ulang tetap menggunakan URL halaman saat ini
      return Promise.resolve(window.location.href.split('#')[0]);
    }

    function selesaikanUiRefresh(btn, overlay) {
      isRefreshingApp = false;
      if (btn) {
        btn.disabled = false;
        btn.classList.remove('is-refreshing');
      }
      if (overlay) overlay.classList.remove('open');
    }

    function softRefreshUjianSiswa() {
      if (isRefreshingApp) return;
      isRefreshingApp = true;

      const btn = document.getElementById('btnHeaderRefresh');
      const overlay = document.getElementById('refreshLoadingOverlay');
      const titleTxt = document.getElementById('refreshLoadingTitle');
      const statusTxt = document.getElementById('refreshLoadingText');

      if (btn) {
        btn.disabled = true;
        btn.classList.add('is-refreshing');
      }
      if (titleTxt) titleTxt.textContent = 'Menyinkronkan Sesi Ujian';
      if (statusTxt) statusTxt.textContent = 'Memperbarui soal, jawaban tersimpan & waktu server...';
      if (overlay) overlay.classList.add('open');

      clearTimeout(cloudDebounceTimer);
      simpanLokal();

      if (!navigator.onLine || typeof google === 'undefined' || !google.script) {
        setTimeout(() => {
          renderNavigasi();
          renderSoalAktif();
          updateOnlineBadge();
          updateJamHeaderDanTicker();
          selesaikanUiRefresh(btn, overlay);
          bukaDialogCbt({
            type: 'warning',
            title: 'Sinkronisasi Lokal Selesai',
            message: 'Perangkat sedang offline. Tampilan soal dan draf lokal telah disegarkan tanpa keluar dari layar penuh.',
            confirmText: 'Lanjutkan'
          });
        }, 450);
        return;
      }

      const durasiTerpakai = Math.max(1, Math.round((appState.totalDetik - appState.sisaDetik) / 60));
      const payload = {
        mapel: appState.exam.mapel,
        agenda: appState.exam.agenda,
        noAbsen: appState.student.noAbsen,
        username: appState.student.username,
        namaMurid: appState.student.nama,
        durasiMenit: durasiTerpakai,
        pindahTab: appState.pindahTab || 0,
        jawaban: appState.answers
      };

      google.script.run
        .withSuccessHandler(res => {
          selesaikanUiRefresh(btn, overlay);

          if (res && res.alreadySubmitted) {
            clearInterval(timerInterval);
            clearInterval(cloudSyncInterval);
            bersihkanLokal();
            bukaDialogCbt({
              type: 'success',
              title: 'Ujian Sudah Tersimpan',
              message: 'Jawaban Anda sudah tercatat selesai di server.',
              confirmText: 'Selesai',
              onConfirm: () => muatUlangAplikasiGas(true)
            });
            return;
          }

          if (!res || !res.success) {
            bukaDialogCbt({
              type: 'error',
              title: 'Sinkronisasi Tertunda',
              message: (res && res.message) ? res.message : 'Gagal menyinkronkan data dengan server. Jawaban lokal Anda tetap aman.',
              confirmText: 'Lanjutkan Ujian'
            });
            return;
          }

          if (res.serverNowMs) {
            serverClockOffsetMs = Number(res.serverNowMs) - Date.now();
          }
          if (Array.isArray(res.jadwalHariIni)) {
            jadwalHariIniList = res.jadwalHariIni;
          }
          if (res.pinGuru) {
            appState.exam.pinGuru = String(res.pinGuru).trim();
          }
          if (Array.isArray(res.soalList) && res.soalList.length > 0) {
            appState.exam.soalList = res.soalList;
            res.soalList.forEach(s => {
              if (s.jenis === 'JODOH' && Array.isArray(s.jodohPilihan) && !appState.jodohShuffled[s.no]) {
                const copy = s.jodohPilihan.slice();
                for (let i = copy.length - 1; i > 0; i--) {
                  const j = Math.floor(Math.random() * (i + 1));
                  [copy[i], copy[j]] = [copy[j], copy[i]];
                }
                appState.jodohShuffled[s.no] = copy;
              }
            });
            if (appState.currentIndex >= res.soalList.length) {
              appState.currentIndex = Math.max(0, res.soalList.length - 1);
            }
          }
          if (res.mergedAnswers && typeof res.mergedAnswers === 'object') {
            appState.answers = Object.assign({}, res.mergedAnswers, appState.answers);
          }

          simpanLokal();
          updateOnlineBadge();
          updateJamHeaderDanTicker();
          renderNavigasi();
          renderSoalAktif();
          updateFullscreenUiState();

          bukaDialogCbt({
            type: 'success',
            title: 'Sesi Berhasil Disinkronkan',
            message: 'Naskah soal, jawaban tersimpan, dan waktu server telah diperbarui.',
            confirmText: 'Lanjutkan Ujian'
          });
        })
        .withFailureHandler(err => {
          selesaikanUiRefresh(btn, overlay);
          bukaDialogCbt({
            type: 'error',
            title: 'Gagal Menyinkronkan',
            message: 'Koneksi ke server terganggu (' + err.message + '). Jawaban lokal Anda tetap tersimpan aman.',
            confirmText: 'Lanjutkan Ujian'
          });
        })
        .softRefreshSesiSiswa(payload);
    }

    async function muatUlangAplikasiGas(skipDraftSave) {
      if (!skipDraftSave && appState.phase === 'IN_PROGRESS') {
        softRefreshUjianSiswa();
        return;
      }

      if (isRefreshingApp) return;
      isRefreshingApp = true;

      const btn = document.getElementById('btnHeaderRefresh');
      const overlay = document.getElementById('refreshLoadingOverlay');
      const titleTxt = document.getElementById('refreshLoadingTitle');
      const statusTxt = document.getElementById('refreshLoadingText');

      if (btn) {
        btn.disabled = true;
        btn.classList.add('is-refreshing');
      }
      if (titleTxt) titleTxt.textContent = 'Memuat Ulang Halaman';
      if (statusTxt) statusTxt.textContent = 'Menyiapkan pembaruan tampilan...';
      if (overlay) overlay.classList.add('open');

      if (!skipDraftSave) {
        await simpanDraftCepatSebelumRefresh();
      }

      window.location.reload();
    }	
