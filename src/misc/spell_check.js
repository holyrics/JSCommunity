function spellCheck(obj) {
    switch (obj.language) {
        case "ru":
        case "uk":
            return spellerYandexImpl(obj);
            
        case "es":
        case "fr":
        case "it":
            return languageToolImpl(obj);

        default:
            return [];
    }
}

function spellerYandexImpl(obj) {
    var opts = {
        type: 'POST',
        headers: {
            'Content-Type': 'application/x-www-form-urlencoded'
        },
        url_suffix: 'checkText',
        data: {
            text: obj.text,
            lang: obj.language
        },
        timeout: 3000
    };
    var r = h.httpRequest('https://speller.yandex.net/services/spellservice.json/', opts);
    var json = JSON.parse(r);
    var arrRowOffset = [];
    var rows = obj.text.split("\n");
    var offset = 0;
    rows.forEach(function(o) {
        arrRowOffset.push(offset);
        offset += o.length() + 1;
    });
    var arr = [];
    json.forEach(function(o) {
        arr.push({
            word: o.word,
            index: (arrRowOffset[o.row] + o.col),
            suggestions: o.s
        });
    });
    return arr;
}

function languageToolImpl(obj) {
    var opts = {
        type: 'POST',
        headers: {
            'Content-Type': 'application/x-www-form-urlencoded'
        },
        url_suffix: 'check',
        data: {
            text: obj.text,
            language: obj.language
        },
        timeout: 5000
    };

    var r = h.httpRequest('https://api.languagetool.org/v2/', opts);
    var json = JSON.parse(r);
    var arr = [];

    if (json && json.matches) {
        json.matches.forEach(function(m) {
            if (m.rule && m.rule.issueType !== 'misspelling') {
                return;
            }            
            var suggestions = [];
            if (m.replacements) {
                m.replacements.forEach(function(rep) {
                    suggestions.push(rep.value);
                });
            }
            arr.push({
                word: obj.text.substring(m.offset, m.offset + m.length),
                index: m.offset,
                suggestions: suggestions
            });
        });
    }

    return arr;
}