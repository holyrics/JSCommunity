// __SCRIPT_SEPARATOR__ - info:7b226e616d65223a22696e666f227d
var mID = '@prcris#m7';
var mUID = mID + '';

//#import modules_generic_functions

function startup(module) {
  mUID = mID + module.id;
  var state = lumiState(module);
  lumiInvalidate(module);
  state.songSerial++;
  state.active = null;
  state.last = '';
  state.song = '';
  state.moving = false;
  state.random = false;
  state.slide = null;
  lumiVideoStartup(module);
  logState(module.settings.log, mUID, 'startup '+ mID);
}

function info() {
    var descriptions = {
        en: '<html>' +
            '• Random mode chooses moving scenes for choruses and instrumentals and static scenes for other slides.<br>' +
            '• Tag mode keeps the same scene across slides. A matching theme tag takes priority over background tags.<br>' +
            '• Choose a closing scene for songs. For blackout, enter the address of a black scene in Lumikit.<br>' +
            '• Select scenes from triggers and playlists. Set video start and end scenes per video, event or general default.<br>' +
            '• Optional BPM sync for lights and video. In slideBPM, 23,2|30,80,5 halves the tempo on slide 23 and sets it to 80 BPM five seconds after slide 30 starts.<br>' + infoVDDMM,
        pt: '<html>' +
            '• O modo aleatório sorteia cenas em movimento para refrões e instrumentais e cenas estáticas para os demais versos.<br>' +
            '• O modo por tags mantém a cena entre versos. A tag associada ao tema tem prioridade sobre as tags do fundo.<br>' +
            '• Escolha uma cena para o fim da música. Para blackout, informe o endereço de uma cena preta do Lumikit.<br>' +
            '• Selecione cenas em gatilhos e na lista de mídias. Configure o início e o fim dos vídeos por vídeo, evento ou padrão geral.<br>' +
            '• Sincronização opcional do BPM das luzes e do vídeo. No campo slideBPM, 23,2|30,80,5 divide o ritmo por dois no verso 23 e ajusta para 80 BPM cinco segundos após o início do verso 30.<br>' + infoVDDMM,
        es: '<html>' +
            '• El modo aleatorio elige escenas en movimiento para estribillos e instrumentales y escenas estáticas para los demás versos.<br>' +
            '• El modo por etiquetas mantiene la escena entre versos. Las etiquetas asociadas al tema tienen prioridad sobre las del fondo.<br>' +
            '• Elige una escena para el final de la canción. Para un apagón, indica la dirección de una escena negra de Lumikit.<br>' +
            '• Selecciona escenas desde disparadores y listas de reproducción. Configura el inicio y el final de los vídeos por vídeo, por evento o de forma general.<br>' +
            '• Sincronización opcional de las luces y el vídeo. En slideBPM, 23,2|30,80,5 reduce el ritmo a la mitad en el verso 23 y lo ajusta a 80 BPM cinco segundos después de iniciar el verso 30.<br>' + infoVDDMM,
        ru: '<html>' +
            '• Случайный режим выбирает динамические сцены для припевов и инструментальных частей, статические — для остальных слайдов.<br>' +
            '• В режиме тегов сцена сохраняется при смене слайдов. Теги темы имеют приоритет над тегами фона.<br>' +
            '• Выберите сцену для завершения песни. Для затемнения укажите адрес чёрной сцены Lumikit.<br>' +
            '• Выбирайте сцены в триггерах и плейлисте. Задавайте сцены начала и конца видео для отдельного ролика, события или всех видео.<br>' +
            '• Синхронизация темпа света и видео по желанию. Значение 23,2|30,80,5 в поле slideBPM уменьшает темп вдвое на слайде 23 и задаёт 80 BPM через пять секунд после начала слайда 30.<br>' + infoVDDMM
    };
    return {
        id: mID,
        name: 'Automatic Lumikit',
        description: descriptions.en,
        allowed_requests: [allowedPrcrisModuleRequests],
        i18n: {
            name: {en: 'Automatic Lumikit', pt: 'Lumikit Automático', es: 'Lumikit Automático', ru: 'Автоматический Lumikit'},
            description: descriptions
        }
    };
}

// __SCRIPT_SEPARATOR__ - info:7b226e616d65223a2266756e6374696f6e73227d
function decodeLight(obj, marker) {
    var slideType = String(obj.slide_type || '') + String(obj.slide_description || '');
    return slideType.indexOf(marker) > -1;
}

function randomizeLight(type) {
    // Sorteia uma cena de luz e grava para não repetir no próximo sorteio
    return type[h.random(0, type.length - 1, 'randomLight')];
}
function setBpm(BPM, module) {
    if (module.settings.autoBpm !== false && isFinite(BPM) && BPM > 29) {
        h.log(mUID, h.i18n('BPM changed to {}.', [BPM]));
        h.hly('SetBpm', { bpm: BPM });
        // Ajusta o BPM das luzes
        if (module.settings.receiverID != null && module.settings.receiverID !== '') {
            jsc.lumikit.setBPM(module.settings.receiverID, BPM);
        }
    }
}

function setTimeoutBPM(module, bpm, slide, time) {
    var state = lumiState(module);
    var songSerial = state.songSerial;
    time = time == 0 ? 500 : time;
    var timeoutDuration = time < 10 ? time * 1000 : time;
    h.log(mUID, h.i18n('Slide {} will set BPM to {} after {} seconds.', [slide, bpm, timeoutDuration / 1000]));
    h.setTimeout(function() {
        if (state.songSerial !== songSerial) return;
        h.log(mUID, h.i18n('Slide {} set BPM to {} after {} seconds.', [slide, bpm, timeoutDuration / 1000]));
        setBpm(bpm, module);
    }, timeoutDuration, mUID + '_alterBPM'); // Tempo em milissegundos
}

function lumiState(module) {
    var key = mID + ':' + module.id;
    var states = h.global.lumikitStates || {};
    h.global.lumikitStates = states;
    if (!states[key]) states[key] = { serial: 0, songSerial: 0 };
    return states[key];
}

function lumiInvalidate(module) {
    var state = lumiState(module);
    state.serial++;
    state.pending = false;
    state.videoEnd = null;
}

// Os atalhos do Lumikit usam 0 para a página 10 e as letras na ordem do teclado.
function lumiParse(code) {
    var text = String(code == null ? '' : code).trim().toUpperCase();
    var match = /^(?:(\d{1,3})\s*[|.,]?\s*)?([ASDFGHJKLZXCVBNM])$/.exec(text);
    var page = 1;
    var scene;
    if (match) {
        page = match[1] === '0' ? 10 : Number(match[1] || 1);
        scene = 'ASDFGHJKLZXCVBNM'.indexOf(match[2]) + 1;
    } else {
        match = /^(?:(\d{1,3})\s*[|.,]\s*)?(\d{1,2})$/.exec(text);
        if (!match) return null;
        page = Number(match[1] || 1);
        scene = Number(match[2]);
    }
    return page >= 1 && page <= 128 && scene >= 1 && scene <= 16 ? {page: page, scene: scene} : null;
}

function lumiSend(module, code) {
    var address = lumiParse(code);
    var receiver = module.settings.receiverID;
    if (!address || receiver == null || String(receiver).trim() === '') {
        if (code) h.log(mUID, 'Lumikit: ' + h.i18n('Check receiver and scene.'));
        return false;
    }
    // Uma cena substitui a anterior. Blackout é uma cena preta criada pelo operador.
    jsc.lumikit.setActiveScene(receiver, address.page, address.scene);
    lumiState(module).last = address.page + '|' + address.scene;
    return true;
}

function lumiTags(value) {
    if (!value) return [];
    if (typeof value === 'string' || typeof value.length !== 'number') value = [value];
    var result = [];
    for (var i = 0; i < value.length; i++) {
        var tag = value[i];
        if (tag == null) continue;
        var name = String(tag.name || tag).trim();
        if (name) result.push(name);
    }
    return result;
}

function lumiTagId(tag) {
    var key = tag.toLowerCase();
    var id = 'scene';
    for (var i = 0; i < key.length; i++) id += '_' + key.charCodeAt(i).toString(36);
    return id;
}

function lumiRead(method) {
    try {
        var response = h.hly(method, {});
        return response && response.data;
    } catch (error) {
        h.log(mUID, method + ': ' + error);
        return null;
    }
}

function lumiEditTags(module) {
    var tags = lumiTags(lumiRead('GetBackgroundTags'));
    var groups = [lumiRead('GetThemes'), lumiRead('GetBackgrounds')];
    for (var g = 0; g < groups.length; g++) {
        var items = groups[g] || [];
        for (var i = 0; i < items.length; i++) tags = tags.concat(lumiTags(items[i] && items[i].tags));
    }
    if (!tags.length) {
        h.notification(h.i18n('No theme or background tags found.'), 4);
        return;
    }
    var fields = [{
        type: 'label', name: h.i18n('Scenes by tag'),
        description: h.i18n('Example: 1A. Leave blank to ignore a tag. The first theme match takes priority over the background.')
    }];
    var seen = {};
    tags.sort();
    for (var j = 0; j < tags.length; j++) {
        var id = lumiTagId(tags[j]);
        if (seen[id]) continue;
        seen[id] = true;
        fields.push({ id: id, name: tags[j], type: 'string' });
    }
    module.inputSettings('tagScenes', fields);
}

function lumiTagScene(module, tags) {
    var values = module.settings.tagScenes || {};
    var names = lumiTags(tags);
    for (var i = 0; i < names.length; i++) {
        var code = values[lumiTagId(names[i])];
        if (lumiParse(code)) return String(code).trim();
    }
    return '';
}

function lumiRandomSlide(module, obj) {
    var s = module.settings;
    var moving = s.movingScene.replace(/\s/g, '').split(',');
    var fixed = s.staticScene.replace(/\s/g, '').split(',');
    var bpm = obj.bpm > 0 || !s.movementRequiresBpm;
    var useMovement = (bpm && obj.slide_show_index < 1) ||
        decodeLight(obj, '/') || (decodeLight(obj, '!') && obj.slide_show_index < 4) ||
        ((decodeLight(obj, '*') || jsc.utils.isInstrumental(obj) || jsc.utils.isChorus(obj)) &&
            bpm && obj.slide_show_index < obj.slide_show_total);
    var state = lumiState(module);
    if (useMovement && state.moving) return;
    var code = randomizeLight(useMovement ? moving : fixed);
    if (lumiSend(module, code)) state.moving = moving.indexOf(code) > -1;
}

function lumiApplyTags(module, force) {
    var state = lumiState(module);
    var theme = lumiRead('GetCurrentTheme');
    var code = lumiTagScene(module, theme && theme.tags);
    if (!code) {
        var background = lumiRead('GetCurrentBackground');
        code = lumiTagScene(module, background && background.tags);
    }
    var fallback = module.settings.noTagAction;
    var random = !code && fallback === 'random';
    if (random && !state.random && state.slide) lumiRandomSlide(module, state.slide);
    state.random = random;
    if (!random) state.moving = false;
    if (!code && fallback === 'default') code = module.settings.defaultLightScene;
    var address = lumiParse(code);
    if (!address) return false;
    if (!force && state.last === address.page + '|' + address.scene) return true;
    return lumiSend(module, code);
}

function lumiScheduleTags(module) {
    var state = lumiState(module);
    if (!state.active || state.video || module.settings.sceneMode !== 'tags') return;
    var serial = ++state.serial;
    state.pending = true;
    h.setTimeout(function() {
        if (state.serial !== serial || !state.active || state.video) return;
        state.pending = false;
        lumiApplyTags(module, false);
    }, 100, mUID + '_tags');
}

function lumiSongId(obj) {
    return obj && obj.id != null ? String(obj.id) : '';
}

function lumiCloseSong(module, obj) {
    var state = lumiState(module);
    var id = lumiSongId(obj) || state.song;
    if (id && state.song && id !== state.song) return;
    if (state.active === false) return;
    lumiInvalidate(module);
    state.active = false;
    state.songSerial++;
    state.moving = false;
    state.slide = null;
    var serial = state.serial;
    h.setTimeout(function() {
        if (state.serial !== serial || state.video || state.active) return;
        var current = lumiRead('GetCurrentPresentation');
        if (current && current.type === 'song' && id && lumiSongId(current) && lumiSongId(current) !== id) return;
        lumiSend(module, module.settings.defaultLightScene);
    }, 400, mUID + '_end');
}

// __SCRIPT_SEPARATOR__ - info:7b226e616d65223a2273657474696e6773227d
function settings(module) {
    return [
        {
            name: h.i18n('About') + ' ' + mID,
            description: infoVDDMM,
            type: 'label'
        },
        {
            id: 'receiverID',
            name: h.i18n('Receiver'),
            description: '',
            type: 'receiver',
            receiver: 'lumikit'
        },
        {
            id: 'sceneMode', type: 'choice',
            name: h.i18n('Lighting mode'),
            allowed_values: [
                { value: 'random', label: h.i18n('Random by slide') },
                { value: 'tags', label: h.i18n('Theme or background tags') }
            ],
            default_value: 'random'
        },
        {
            id: 'configureTagScenes', type: 'button',
            name: h.i18n('Map tags to scenes'),
            button_label: h.i18n('Configure'),
            action: function() { lumiEditTags(module); }
        },
        {
            id: 'noTagAction', type: 'choice',
            name: h.i18n('No matching tag'),
            allowed_values: [
                { value: 'hold', label: h.i18n('Keep current lighting') },
                { value: 'default', label: h.i18n('Use default scene') },
                { value: 'random', label: h.i18n('Random by slide') }
            ],
            default_value: 'hold'
        },
        {
            id: 'autoBpm', type: 'boolean', default_value: true,
            label: h.i18n('Adjust BPM automatically'),
            description: h.i18n('Includes song BPM and slideBPM changes.')
        },
        {
            id: 'lumikit_scenes', type: 'object_model_manage_list', model: 'lumikit_scene',
            name: h.i18n('Scenes for external actions'),
            description: h.i18n('Save a name and address for triggers and media. For blackout, add a black Lumikit scene.')
        },
        {
            id: 'configure_default_video_lighting', type: 'button',
            name: h.i18n('Default video scenes'),
            button_label: h.i18n('Configure'),
            action: function() { lumiConfigureVideo(module, false); }
        },
        {
            id: 'movingScene',
            name: h.i18n('Moving scenes'),
            description: h.i18n('Enter moving scene codes separated by commas, e.g. 1L,1C,1V.'),
            type: 'string',
            default_value: '1L,1C,1V,1B,1N,1M'
        },
        {
            id: 'staticScene',
            name: h.i18n('Static scenes'),
            description: h.i18n('Enter static scene codes separated by commas, e.g. 1A,1S,1D.'),
            type: 'string',
            default_value: '1A,1S,1D,1F,1G,1H'
        },
        {
            id: 'movementRequiresBpm',
            name: h.i18n('Require BPM for moving scenes'),
            description: h.i18n('Use moving scenes only for songs with a BPM, unless forced by a slide marker.'),
            type: 'boolean',
            default_value: true
        },
        {
            id: 'defaultLightScene',
            name: h.i18n('Default scene at song end'),
            description: h.i18n('Example: 1J. Leave blank to keep the lighting.'),
            type: 'string',
            default_value: '1J'
        },
        {
            type: 'separator'
        },
        {
            id: 'log',
            label: h.i18n('Enable logging'),
            type: 'boolean',
            onchange: function(obj) {
                logState(obj.input.log, mUID, h.i18n('Settings changed') + ' ' + mID); // Habilita ou desabilita o log de acordo com a configuração
            }
        }
    ];
}

// __SCRIPT_SEPARATOR__ - info:7b226e616d65223a227472696767657273227d
// Triggers

function triggers(module) {
    var arr = [];

    if (isDev() && module.settings.log) {
        h.openWindow('js_monitor');
    }

    arr.push({
        id: 'lumikitChangeScene_' + mUID,
        when: 'displaying',
        item: 'any_song_slide',
        action: function(obj) {
            var state = lumiState(module);
            if (state.video) return;
            if (module.settings.sceneMode !== 'tags') {
                lumiRandomSlide(module, obj);
                return;
            }
            if (!state.active) return;
            state.slide = obj;
            if (state.random && !state.pending) lumiRandomSlide(module, obj);
        }
    });

    function watch(item) {
        arr.push({
            id: mUID + '_tags_' + item, when: 'displaying', item: item,
            action: function() { lumiScheduleTags(module); }
        });
    }
    watch('any_theme');
    watch('any_background');

    // Verifica se existe um campo extra com marcação do verso, bpm
    // Usando a seguinte sintaxe: 23,2|30,80 que significa
    // no slide 23 divida o bpm por 2, e no 30 ajuste o bpm para 80
    arr.push({
        id: "BPM_variable_" + mUID,
        when: "displaying",
        item: "any_song_slide",
        action: function(obj) {
            try {
                if (module.settings.autoBpm !== false && obj.slideBPM != null) {
                    var slides = obj.slideBPM.split('|');
                    for (var j = 0; j < slides.length; j++) {
                        var bpmInfo = slides[j].split(',');
                        var slide = bpmInfo[0];
                        if (slide == obj.slide_show_index) {
                             var bpm = bpmInfo[1];
                             var time = bpmInfo[2] || 0;
                             h.log(mUID, h.i18n('Variable BPM found: {}', [slides[j]]));
                             if (bpm == '!') { bpm = obj.bpm * 2; }
                             else if (bpm < 4) { bpm = obj.bpm / bpm; }
                             setTimeoutBPM(module, parseInt(bpm).toFixed(0), slide, time);
                        }
                    }
                }
            } catch (e) { h.log(mUID, h.i18n('Error: {}', [String(e)])); }
        }
    });

    arr.push({
        id: 'lumikitResetScene_' + mUID,
        when: 'closing',
        item: 'any_song',
        action: function(obj) { lumiCloseSong(module, obj); }
    });

    arr.push({
        id: 'lumikitSetBpm_' + mUID,
        when: 'displaying',
        item: 'any_song',
        action: function(obj) {
            var state = lumiState(module);
            lumiInvalidate(module);
            state.songSerial++;
            state.active = true;
            state.song = lumiSongId(obj);
            state.moving = false;
            state.slide = null;
            state.random = false;
            lumiScheduleTags(module);
            setBpm(obj.bpm, module);
        }
    });

    return arr.concat(lumiVideoTriggers(module));
}

// __SCRIPT_SEPARATOR__ - info:7b226e616d65223a226175646974227d
function lumiAudit(module) {
  if (module.settings.sceneMode !== 'tags') {
    h.notification(h.i18n('Select tag mode to check the playlist lighting.'), 5);
    return;
  }

  var errors = [];
  var issues = [];
  var songCount = 0;
  var themes = Object.create(null);
  var backgrounds = Object.create(null);
  var seenSongs = Object.create(null);

  function read(action, params, message, list) {
    try {
      var response = h.hly(action, params);
      if (response && response.status === 'ok' && response.data &&
          (!list || typeof response.data.length === 'number')) {
        return response.data;
      }
    } catch (error) {
      errors.push(message + ' (' + error + ')');
      return null;
    }
    errors.push(message);
    return null;
  }

  function referenceId(value) {
    if (value && typeof value === 'object') {
      value = value.id != null ? value.id : value.background_id;
    }
    return value == null ? '' : String(value);
  }

  function indexReferences(items, map) {
    for (var i = 0; items && i < items.length; i++) {
      var item = items[i];
      var id = referenceId(item);
      if (id) map['id:' + id] = item;
      if (item && item.name) map['name:' + String(item.name).trim().toLowerCase()] = item;
    }
  }

  function find(map, value) {
    var name = value && (value.name || value);
    return map['id:' + referenceId(value)] || map['name:' + String(name || '').trim().toLowerCase()];
  }

  function songIssues(song, songName) {
    var theme = find(themes, song.theme);
    if (theme && lumiTagScene(module, theme.tags)) return;
    var seen = Object.create(null);
    var hasBackground = false;
    var slides = song.slides || [];
    for (var i = 0; i < slides.length; i++) {
      var id = referenceId(slides[i] && slides[i].background_id);
      if (!id || seen[id]) continue;
      seen[id] = true;
      hasBackground = true;
      var ref = find(backgrounds, id) || find(themes, id);
      if (!ref || !lumiTagScene(module, ref.tags)) {
        issues.push({ song: songName, reference: ref && ref.name || id });
      }
    }
    if (!hasBackground) {
      issues.push({song: songName, reference: theme && theme.name ||
        h.i18n('No theme or background available')});
    }
  }

  var playlist = read('GetMediaPlaylist', {}, h.i18n('Could not read the media playlist.'), true);
  if (playlist && playlist.length) {
    indexReferences(read('GetThemes', {}, h.i18n('Could not load themes.'), true), themes);
    indexReferences(read('GetBackgrounds', {}, h.i18n('Could not load backgrounds.'), true), backgrounds);
  }

  if (playlist && !errors.length) {
    for (var i = 0; i < playlist.length; i++) {
      var item = playlist[i] || {};
      var type = String(item.type || '').toLowerCase();
      if (type !== 'song' && type !== 'lyrics') continue;
      var id = referenceId(item.song_id) || referenceId(item.id);
      var name = item.name || id;
      if (!id) {
        errors.push(h.i18n('The song item has no identifier.') + (name ? ' ' + name : ''));
        continue;
      }
      if (seenSongs[id]) continue;
      seenSongs[id] = true;
      var song = read('GetSong', { id: id, fields: 'id,title,theme,slides' },
        h.i18n('Could not load the song "{}".', [name]));
      if (!song) continue;
      songCount++;
      songIssues(song, song.title || name);
    }
  }

  if (!issues.length && !errors.length) {
    h.notification(h.i18n('Lighting checked. Songs with no issues: {}', [songCount]), 4);
    return;
  }

  var content = [{
    type: 'title',
    label: issues.length
      ? h.i18n('Songs with lighting issues')
      : h.i18n('Lighting check incomplete')
  }, { type: 'separator' }];
  for (var j = 0; j < issues.length; j++) {
    content.push({ type: 'title', label: h.i18n('Song: {}', [issues[j].song]) });
    content.push({ type: 'title', label: h.i18n('Theme or background: {}', [issues[j].reference]) });
    content.push({ type: 'separator' });
  }
  if (issues.length) {
    content.push({ type: 'title', label: h.i18n('Under “Map tags to scenes”, link a theme or background tag to a valid scene code, such as 1A.') });
  }
  for (var k = 0; k < errors.length; k++) {
    content.push({ type: 'title', label: errors[k] });
  }
  h.input(content);
}

// __SCRIPT_SEPARATOR__ - info:7b226e616d65223a22766964656f4c69676874696e67227d
function lumiVideoKey(item, fromList) {
  if (!item || item.is_dir === true || item.isDir === true) return '';
  var fullname = item.file_fullname;
  var raw = fullname || item.file_relative_path || (fromList && item.name);
  if (!raw) return '';
  var path = String(raw).replace(/\\/g, '/').replace(/\/+/g, '/').replace(/^\.\//, '');
  if (!fullname && item.file_relative_path) path = path.replace(/^video\//i, '');
  return path.toLowerCase();
}

function lumiVideoItemKey(key) {
  return 'lumikit_video_v1|' + key;
}

function lumiVideoEventKey(name) {
  return 'lumikit_video_event_v1|' + name.toLowerCase();
}

function lumiVideoCurrentEvent() {
  var event = h.hly('GetCurrentSchedule');
  var first = event && event.data && event.data[0];
  return first && first.name ? String(first.name).trim() : '';
}

function lumiVideoDefaultKey() {
  return 'lumikit_video_default_v1';
}

function lumiVideoError(module, error) {
  var message = h.i18n('Lumikit video lighting: {}', [String(error.message || error)]);
  try { module.log(message); } catch (ignoredLog) {}
  try { h.notificationError(message, 5); } catch (ignoredNotification) {}
}

function lumiVideoCode(value, strict) {
  if (value == null || (typeof value === 'string' && !value.trim())) return '';
  if (typeof value === 'string' && lumiParse(value.trim())) return value.trim().toUpperCase();
  if (strict) throw new Error(h.i18n('Use a valid scene code, such as 1A or 2.3.'));
  return '';
}

function lumiVideoRead(module, key) {
  var saved = module.restore(key, {}) || {};
  var next = {};
  var start = lumiVideoCode(saved.start == null ? null : String(saved.start), false);
  var end = lumiVideoCode(saved.end == null ? null : String(saved.end), false);
  if (start) next.start = start;
  if (end) next.end = end;
  return next;
}

function lumiVideoRepaint() {
  try { h.repaint('media_playlist'); } catch (ignoredPlaylist) {}
  try { h.repaint('video_library'); } catch (ignoredLibrary) {}
}

function lumiVideoInput(saved, phase) {
  return {
    id: phase, type: 'string', default_value: saved[phase] || '',
    name: phase === 'start' ? h.i18n('Scene on start') : h.i18n('Scene on end'),
    description: h.i18n('Examples: 1A or 2.3. Leave blank to use the next available setting.'),
    validator: function(value) {
      try { lumiVideoCode(value == null ? null : String(value), true); return true; }
      catch (error) { return error.message; }
    }
  };
}

function lumiVideoEdit(module, key, title, description, phases) {
  var saved = lumiVideoRead(module, key);
  var inputs = [{type: 'title', name: title}, {type: 'label', name: description}];
  for (var i = 0; i < phases.length; i++) inputs.push(lumiVideoInput(saved, phases[i]));
  var answer = h.inputV2(inputs);
  if (answer == null) return false;
  // Preserve a outra fase quando ela não fizer parte deste formulário.
  var next = lumiVideoRead(module, key);
  for (var j = 0; j < phases.length; j++) {
    var phase = phases[j];
    var code = lumiVideoCode(answer[phase] == null ? null : String(answer[phase]), true);
    if (code) next[phase] = code;
    else delete next[phase];
  }
  module.store(key, next);
  lumiVideoRepaint();
  h.notification(h.i18n('Video lighting saved.'), 3);
  return true;
}

function lumiConfigureVideo(module, byEvent) {
  try {
    if (byEvent) {
      var eventName = lumiVideoCurrentEvent();
      if (!eventName) throw new Error(h.i18n('No current event found.'));
      return lumiVideoEdit(module, lumiVideoEventKey(eventName), h.i18n('Video lighting for event: {}', [eventName]), h.i18n('The individual scene takes priority. Blank phases use the general default.'), ['start', 'end']);
    }
    return lumiVideoEdit(module, lumiVideoDefaultKey(), h.i18n('Default video lighting'),
      h.i18n('Used when there is no scene for this phase on the video or event. With no scene, lighting stays unchanged.'), ['start', 'end']);
  } catch (error) {
    lumiVideoError(module, error);
    return false;
  }
}

function lumiVideoContextEdit(module, item, phase) {
  try {
    var key = lumiVideoKey(item, false);
    if (!key) throw new Error(h.i18n('Select an individual video.'));
    var label = String(item.file_fullname || item.file_relative_path);
    var help = phase === 'start' ? h.i18n('The individual scene takes priority over the event and general default.') :
      h.i18n('The end scene is used when the video closes, including when interrupted. Pausing does not close it.');
    lumiVideoEdit(module, lumiVideoItemKey(key), label, help, [phase]);
  } catch (error) { lumiVideoError(module, error); }
}

function contextActions(module) {
  return [
    {name: h.i18n('Lumikit lights on video start'), icon: 'emoji_objects', types: ['video'],
      action: function(evt) { lumiVideoContextEdit(module, evt && evt.item, 'start'); }},
    {name: h.i18n('Lumikit lights on video end'), icon: 'emoji_objects', types: ['video'],
      action: function(evt) { lumiVideoContextEdit(module, evt && evt.item, 'end'); }}
  ];
}

function listCellRendererBadges(module) {
  function render(evt) {
    try {
      var item = evt && evt.source;
      if (!item || (item.type && item.type !== 'video')) return null;
      var key = lumiVideoKey(item, true);
      if (!key) return null;
      var saved = lumiVideoRead(module, lumiVideoItemKey(key));
      // O Holyrics inclui o fragmento no HTML da linha. Não abrir/fechar <html>.
      var icons = '';
      if (saved.start) icons += "<img src='icon:emoji_objects,16,FFC107'>";
      if (saved.end) icons += "<img src='icon:emoji_objects,16,000000'>";
      return icons ? {type: 'text', value: icons, position: 'left'} : null;
    } catch (ignored) { return null; }
  }
  return {video_library: render, media_playlist: render};
}

function lumiVideoResolve(module, current, phase) {
  var code = lumiVideoRead(module, lumiVideoItemKey(current.key))[phase];
  if (!code && current.eventName) code = lumiVideoRead(module, lumiVideoEventKey(current.eventName))[phase];
  return code || lumiVideoRead(module, lumiVideoDefaultKey())[phase] || '';
}

function lumiVideoSend(module, code) {
  try {
    if (!code || !lumiSend(module, code)) return false;
    lumiInvalidate(module);
    return true;
  } catch (error) {
    lumiVideoError(module, error);
    return false;
  }
}

function lumiVideoPhaseCode(module, current, phase) {
  if (!current) return '';
  try { return lumiVideoResolve(module, current, phase); }
  catch (error) { lumiVideoError(module, error); return ''; }
}

function lumiVideoQueueEnd(module, state, current) {
  var code = lumiVideoPhaseCode(module, current, 'end');
  if (!code) return;
  var pending = {songSerial: state.songSerial};
  state.videoEnd = pending;
  // As duas ordens de evento são possíveis. A janela permite ao START do
  // próximo vídeo prevalecer quando o Holyrics entrega closing primeiro.
  h.setTimeout(function() {
    if (state.videoEnd !== pending) return;
    state.videoEnd = null;
    if (!state.video && state.songSerial === pending.songSerial) lumiVideoSend(module, code);
  }, 60, mUID + '_videoEnd');
}

function lumiVideoDisplaying(module, item) {
  var key = lumiVideoKey(item, false);
  if (!key) return;
  var state = lumiState(module);
  if (state.videoItem && state.videoItem.key === key) return;
  var previous = state.videoItem;
  var eventName = '';
  try { eventName = lumiVideoCurrentEvent(); } catch (error) { lumiVideoError(module, error); }
  var current = {key: key, eventName: eventName, songSerial: state.songSerial};
  state.videoItem = current;
  state.video = lumiVideoSend(module, lumiVideoPhaseCode(module, current, 'start'));
  // Quando o START novo assume a luz, não acender a cena END intermediária.
  if (state.video) state.videoEnd = null;
  else lumiVideoQueueEnd(module, state, previous);
}

function lumiVideoClosing(module, item) {
  var state = lumiState(module);
  var current = state.videoItem;
  if (!current || lumiVideoKey(item, false) !== current.key) return;
  state.videoItem = null;
  var hadPriority = state.video;
  state.video = false;
  // O início da próxima música pode chegar antes do fechamento do vídeo.
  if (state.active && state.songSerial !== current.songSerial) {
    if (hadPriority) lumiScheduleTags(module);
    return;
  }
  lumiVideoQueueEnd(module, state, current);
}

function lumiVideoTriggers(module) {
  return [
    {id: mUID + '_video_start', when: 'displaying', item: 'any_video',
      action: function(item) { lumiVideoDisplaying(module, item); }},
    {id: mUID + '_video_end', when: 'closing', item: 'any_video',
      action: function(item) { lumiVideoClosing(module, item); }}
  ];
}

function lumiVideoStartup(module) {
  var state = lumiState(module);
  state.video = false;
  state.videoItem = null;
  state.videoEnd = null;
  h.setTimeout(lumiVideoRepaint, 500, mUID + '_badges');
}

// #m7 / video_properties_v1 (jslib_call): payload JSON com version=1,
// operation=read|write e video={file_fullname|file_relative_path}.
// write substitui o cadastro individual por properties={start?,end?} (códigos
// de cena) ou null (limpa). read devolve apenas a configuração individual.
// callEx ignora return; informe o reply_key exclusivo abaixo com h.uuid().
// O chamador lê o global e o limpa. Nenhuma operação envia cena à mesa.
function lumiVideoProperties(module) {
  return {
    id: 'video_properties_v1', name: h.i18n('Individual Lumikit video lighting settings'),
    available_for: 'jslib_call', input: [{id: 'payload', type: 'string', name: 'JSON'}],
    action: function(evt) {
      var replyKey = '';
      var result;
      try {
        var input = evt && (evt.input || evt);
        var request = JSON.parse(String(input && input.payload));
        if (request && request.reply_key != null) {
          var candidate = String(request.reply_key);
          if (!/^@prcris#lumikit_video_properties_reply_v1\|[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i.test(candidate)) {
            throw new Error(h.i18n('Invalid reply channel.'));
          }
          replyKey = candidate;
        }
        var key = request && lumiVideoKey(request.video, false);
        if (!key || request.version !== 1 || (request.operation !== 'read' && request.operation !== 'write')) {
          throw new Error(h.i18n('Invalid request.'));
        }
        var storeKey = lumiVideoItemKey(key);
        if (request.operation === 'write') {
          if (!Object.prototype.hasOwnProperty.call(request, 'properties')) {
            throw new Error(h.i18n('Provide the video properties.'));
          }
          var value = request.properties;
          var next = {};
          if (value !== null) {
            if (typeof value !== 'object' || Array.isArray(value) || Object.keys(value).some(function(field) {
              return field !== 'start' && field !== 'end';
            })) throw new Error(h.i18n('Invalid scene properties.'));
            var start = lumiVideoCode(value.start, true);
            var end = lumiVideoCode(value.end, true);
            if (start) next.start = start;
            if (end) next.end = end;
          }
          module.store(storeKey, next);
          lumiVideoRepaint();
        }
        var saved = lumiVideoRead(module, storeKey);
        result = {ok: true, version: 1, properties: saved.start || saved.end ? saved : null};
      } catch (error) { result = {ok: false, version: 1, error: String(error.message || error)}; }
      var response = JSON.stringify(result);
      if (replyKey) h.setGlobal(replyKey, response, 30);
      return response;
    }
  };
}

// __SCRIPT_SEPARATOR__ - info:7b226e616d65223a22616374696f6e73227d
function objectModels(module) {
    return [{
        id: 'lumikit_scene', name: h.i18n('Lumikit scene'),
        struct: [
            { id: 'name', type: 'string', name: h.i18n('Name in Holyrics') },
            { id: 'address', type: 'string', name: h.i18n('Scene address (e.g. 1A)') }
        ],
        onchange: function() {
            h.setTimeout(function() {
                if (module.updatePublicActions) module.updatePublicActions();
            }, 100, mUID + '_refresh');
        }
    }];
}

function lumiChoices(module) {
    var list;
    try {
        var ctrl = module && module.getObjectModelCtrl && module.getObjectModelCtrl('lumikit_scene');
        list = ctrl && ctrl.getAll ? ctrl.getAll() : [];
    } catch (error) {
        h.log(mUID, 'Lumikit: ' + error);
        return [];
    }
    var choices = [];
    var seen = {};
    for (var i = 0; list && i < list.length; i++) {
        var code = String(list[i].address || '').trim().toUpperCase();
        var address = lumiParse(code);
        if (!address) continue;
        var key = address.page + '|' + address.scene;
        if (seen[key]) continue;
        seen[key] = true;
        choices.push({value: code, label: list[i].name ? list[i].name + ' (' + code + ')' : code});
    }
    return choices;
}

function actions(module) {
    return [
        { id: 'configure_event_video_lighting', label: '', icon: 'event',
          hint: h.i18n('Configure video scenes for the current event'),
          action: function() { lumiConfigureVideo(module, true); } },
        { id: 'check_cult_lighting', label: '', icon: 'fact_check',
          hint: h.i18n('Check service lighting'),
          action: function() { lumiAudit(module); } }
    ];
}

function lumiManual(module, code) {
    if (!lumiParse(code)) throw new Error(h.i18n('Enter one valid scene, e.g. 1A.'));
    if (!lumiSend(module, code)) throw new Error(h.i18n('Check the Lumikit receiver.'));
    lumiInvalidate(module);
}

function lumiScriptAction(module) {
    return {
        id: 'script_scene_v1', available_for: 'jslib_call',
        name: h.i18n('Select a script scene'),
        input: [
            { id: 'code', type: 'string', name: h.i18n('Scene') },
            { id: 'reply_key', type: 'string', name: h.i18n('Reply key') }
        ],
        action: function(evt) {
            var input = evt && evt.input || evt || {};
            var key = String(input.reply_key || '');
            if (key && !/^@prcris#lumikit_script_reply_v1\|[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i.test(key)) {
                throw new Error(h.i18n('Invalid reply key.'));
            }
            var result;
            try {
                lumiManual(module, input.code);
                result = {success: true, scene: lumiParse(input.code)};
            } catch (error) {
                result = {success: false, error: String(error)};
            }
            var text = JSON.stringify(result);
            if (key) h.setGlobal(key, text, 30);
            return text;
        }
    };
}

function publicActions(mod) {
    if (!mod && typeof module !== 'undefined') mod = module;
    var choices = lumiChoices(mod);
    var scene = { id: 'code', name: h.i18n('Scene'), type: 'string' };
    if (choices.length) {
        scene.type = 'choice';
        scene.allowed_values = choices;
    }
    return [{
        id: 'select_scene', icon: 'emoji_objects',
        name: h.i18n('Select Lumikit scene'),
        description: h.i18n('The selected scene replaces the current one.'),
        input: [scene],
        action: function(evt) {
            var input = evt && evt.input || evt || {};
            try { lumiManual(mod, input.code); }
            catch (error) { h.notification(String(error), 4); }
        }
    }, {
        id: 'default_scene', icon: 'emoji_objects',
        name: h.i18n('Select closing scene'),
        action: function() {
            if (mod.settings.defaultLightScene) lumiManual(mod, mod.settings.defaultLightScene);
        }
    }, {
        id: 'apply_tags', icon: 'emoji_objects',
        name: h.i18n('Apply current lighting tags'),
        action: function() { lumiInvalidate(mod); lumiApplyTags(mod, true); }
    }, lumiVideoProperties(mod), lumiScriptAction(mod)];
}
