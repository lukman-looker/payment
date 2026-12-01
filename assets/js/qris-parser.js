const SeaBankQRIS = (function () {
    const ACQUIRER_NNS_MAP = {
        "93600002": { short: "BRI", full: "BANK BRI" },
        "93600008": { short: "MANDIRI", full: "BANK MANDIRI" },
        "93600009": { short: "BNI", full: "BANK BNI" },
        "93600011": { short: "DANAMON", full: "BANK DANAMON" },
        "93600013": { short: "PERMATA", full: "BANK PERMATA" },
        "93600014": { short: "BCA", full: "BANK BCA" },
        "93600016": { short: "MAYBANK", full: "MAYBANK" },
        "93600019": { short: "PANIN", full: "BANK PANIN" },
        "93600022": { short: "CIMB NIAGA", full: "BANK CIMB NIAGA" },
        "93600023": { short: "UOB", full: "BANK UOB" },
        "93600028": { short: "OCBC NISP", full: "BANK OCBC NISP" },
        "93600037": { short: "ARTHA GRAHA", full: "BANK ARTHA GRAHA" },
        "93600042": { short: "MUFG", full: "MUFG BANK" },
        "93600046": { short: "DBS", full: "BANK DBS" },
        "93600076": { short: "BUMI ARTA", full: "BANK BUMI ARTA" },
        "93600087": { short: "HSBC", full: "HSBC" },
        "93600095": { short: "JTRUST", full: "BANK JTRUST" },
        "93600097": { short: "MAYAPADA", full: "BANK MAYAPADA" },
        "93600110": { short: "BJB", full: "BANK BJB" },
        "93600111": { short: "BANK DKI", full: "BANK DKI" },
        "93600112": { short: "BPD DIY", full: "BANK BPD DIY" },
        "93600113": { short: "BANK JATENG", full: "BANK JATENG" },
        "93600114": { short: "BANK JATIM", full: "BANK JATIM" },
        "93600115": { short: "BANK JAMBI", full: "BANK JAMBI" },
        "93600116": { short: "BANK ACEH", full: "BANK ACEH SYARIAH" },
        "93600117": { short: "BANK SUMUT", full: "BANK SUMUT" },
        "93600118": { short: "BANK NAGARI", full: "BANK NAGARI" },
        "93600119": { short: "BANK RIAU KEPRI", full: "BANK RIAU KEPRI" },
        "93600120": { short: "BANK SUMSEL BABEL", full: "BANK SUMSEL BABEL" },
        "93600121": { short: "BANK LAMPUNG", full: "BANK LAMPUNG" },
        "93600122": { short: "BANK KALSEL", full: "BANK KALSEL" },
        "93600123": { short: "BANK KALBAR", full: "BANK KALBAR" },
        "93600124": { short: "BANK KALTIMTARA", full: "BANK KALTIMTARA" },
        "93600125": { short: "BANK KALTENG", full: "BANK KALTENG" },
        "93600126": { short: "BANK SULSELBAR", full: "BANK SULSELBAR" },
        "93600127": { short: "BANK SULUTGO", full: "BANK SULUTGO" },
        "93600128": { short: "BANK NTB SYARIAH", full: "BANK NTB SYARIAH" },
        "93600129": { short: "BPD BALI", full: "BANK BPD BALI" },
        "93600130": { short: "BANK NTT", full: "BANK NTT" },
        "93600131": { short: "BANK MALUKU MALUT", full: "BANK MALUKU MALUT" },
        "93600132": { short: "BANK PAPUA", full: "BANK PAPUA" },
        "93600133": { short: "BANK BENGKULU", full: "BANK BENGKULU" },
        "93600134": { short: "BANK SULTENG", full: "BANK SULTENG" },
        "93600135": { short: "BANK SULTRA", full: "BANK SULTRA" },
        "93600137": { short: "BANK BANTEN", full: "BANK BANTEN" },
        "93600147": { short: "MUAMALAT", full: "BANK MUAMALAT" },
        "93600151": { short: "MESTIKA", full: "BANK MESTIKA" },
        "93600152": { short: "SHINHAN", full: "BANK SHINHAN" },
        "93600153": { short: "SINARMAS", full: "BANK SINARMAS" },
        "93600157": { short: "MASPION", full: "BANK MASPION" },
        "93600161": { short: "GANESHA", full: "BANK GANESHA" },
        "93600164": { short: "ICBC", full: "BANK ICBC" },
        "93600167": { short: "QNB", full: "BANK QNB" },
        "93600200": { short: "BTN", full: "BANK BTN" },
        "93600212": { short: "WOORI SAUDARA", full: "BANK WOORI SAUDARA" },
        "93600213": { short: "BTPN", full: "BANK BTPN" },
        "93600425": { short: "BJB SYARIAH", full: "BANK BJB SYARIAH" },
        "93600426": { short: "MEGA", full: "BANK MEGA" },
        "93600441": { short: "KB BUKOPIN", full: "BANK KB BUKOPIN" },
        "93600451": { short: "BSI", full: "BANK BSI" },
        "93600484": { short: "KEB HANA", full: "BANK KEB HANA" },
        "93600485": { short: "MNC BANK", full: "MNC BANK" },
        "93600490": { short: "NEO COMMERCE", full: "BANK NEO COMMERCE" },
        "93600494": { short: "BANK RAYA", full: "BANK RAYA" },
        "93600501": { short: "DIGITAL BCA", full: "BANK DIGITAL BCA" },
        "93600503": { short: "NOBU", full: "BANK NOBU" },
        "93600506": { short: "MEGA SYARIAH", full: "BANK MEGA SYARIAH" },
        "93600513": { short: "BANK INA", full: "BANK INA PERDANA" },
        "93600521": { short: "KB BUKOPIN SYARIAH", full: "BANK KB BUKOPIN SYARIAH" },
        "93600523": { short: "SAMPOERNA", full: "BANK SAHABAT SAMPOERNA" },
        "93600535": { short: "SeaBank", full: "SeaBank" },
        "93600536": { short: "BCA SYARIAH", full: "BANK BCA SYARIAH" },
        "93600542": { short: "BANK JAGO", full: "BANK JAGO" },
        "93600547": { short: "BTPN SYARIAH", full: "BANK BTPN SYARIAH" },
        "93600553": { short: "BANK MAYORA", full: "BANK MAYORA" },
        "93600567": { short: "ALLO BANK", full: "ALLO BANK" },
        "93600789": { short: "IMKAS", full: "IMKAS" },
        "93600811": { short: "OttoPay", full: "OttoPay" },
        "93600812": { short: "KasPro", full: "KasPro" },
        "93600813": { short: "SpeedCash", full: "SpeedCash" },
        "93600814": { short: "Netzme", full: "Netzme" },
        "93600815": { short: "BluePay", full: "BluePay" },
        "93600816": { short: "MotionPay", full: "MotionPay" },
        "93600817": { short: "AstraPay", full: "AstraPay" },
        "93600818": { short: "i.Saku", full: "i.Saku" },
        "93600822": { short: "Espay", full: "Espay" },
        "93600898": { short: "Payfazz", full: "Payfazz" },
        "93600899": { short: "DOKU", full: "DOKU" },
        "93600911": { short: "LinkAja", full: "LinkAja" },
        "93600912": { short: "OVO", full: "OVO" },
        "93600914": { short: "GoPay", full: "GoPay" },
        "93600915": { short: "DANA", full: "DANA" },
        "93600917": { short: "Finpay", full: "Finpay" },
        "93600918": { short: "ShopeePay", full: "ShopeePay" },
        "93600919": { short: "PayTren", full: "PayTren" },
        "93600930": { short: "Midtrans", full: "Midtrans" },
        "93600931": { short: "Xendit", full: "PT Sinar Digital Terdepan" },
        "93600932": { short: "InterActive", full: "InterActive QRIS" },
        "93600933": { short: "OY!", full: "OY! Indonesia" }
    };

    const ACQUIRER_DOMAIN_MAP = {
        "BRI": { short: "BRI", full: "BANK BRI" },
        "BANKMANDIRI": { short: "MANDIRI", full: "BANK MANDIRI" },
        "MANDIRI": { short: "MANDIRI", full: "BANK MANDIRI" },
        "BNI": { short: "BNI", full: "BANK BNI" },
        "BCA": { short: "BCA", full: "BANK BCA" },
        "BANKBSI": { short: "BSI", full: "BANK BSI" },
        "BSI": { short: "BSI", full: "BANK BSI" },
        "SEABANK": { short: "SeaBank", full: "SeaBank" },
        "GO-JEK": { short: "GoPay", full: "GoPay" },
        "GOJEK": { short: "GoPay", full: "GoPay" },
        "GOPAY": { short: "GoPay", full: "GoPay" },
        "OVO": { short: "OVO", full: "OVO" },
        "DANA": { short: "DANA", full: "DANA" },
        "AIRPAY": { short: "ShopeePay", full: "ShopeePay" },
        "SHOPEE": { short: "ShopeePay", full: "ShopeePay" },
        "SHOPEEPAY": { short: "ShopeePay", full: "ShopeePay" },
        "LINKAJA": { short: "LinkAja", full: "LinkAja" },
        "NOBUBANK": { short: "NOBU", full: "BANK NOBU" },
        "CIMBNIAGA": { short: "CIMB NIAGA", full: "BANK CIMB NIAGA" },
        "PERMATABANK": { short: "PERMATA", full: "BANK PERMATA" },
        "DANAMON": { short: "DANAMON", full: "BANK DANAMON" },
        "BTN": { short: "BTN", full: "BANK BTN" },
        "BANKMEGA": { short: "MEGA", full: "BANK MEGA" },
        "MAYBANK": { short: "MAYBANK", full: "MAYBANK" },
        "OCBCNISP": { short: "OCBC NISP", full: "BANK OCBC NISP" },
        "BTPN": { short: "BTPN", full: "BANK BTPN" },
        "BANKJATIM": { short: "BANK JATIM", full: "BANK JATIM" },
        "BANKJATENG": { short: "BANK JATENG", full: "BANK JATENG" },
        "BANKBJB": { short: "BJB", full: "BANK BJB" },
        "BANKDKI": { short: "BANK DKI", full: "BANK DKI" },
        "JAGO": { short: "BANK JAGO", full: "BANK JAGO" },
        "DOKU": { short: "DOKU", full: "DOKU" },
        "TELKOM": { short: "Finpay", full: "Finpay" },
        "FINPAY": { short: "Finpay", full: "Finpay" },
        "PAYFAZZ": { short: "Payfazz", full: "Payfazz" },
        "OTTO": { short: "OttoPay", full: "OttoPay" },
        "MIDTRANS": { short: "Midtrans", full: "Midtrans" },
        "XENDIT": { short: "Xendit", full: "PT Sinar Digital Terdepan" },
        "SINARDIGITAL": { short: "Xendit", full: "PT Sinar Digital Terdepan" },
        "ASTRAPAY": { short: "AstraPay", full: "AstraPay" },
        "NETZME": { short: "Netzme", full: "Netzme" },
        "SPEEDCASH": { short: "SpeedCash", full: "SpeedCash" },
        "INTERACTIVE": { short: "InterActive", full: "InterActive QRIS" }
    };

    function parseTLV(raw) {
        const result = {};
        if (typeof raw !== "string") return result;
        let offset = 0;
        const total = raw.length;
        while (offset + 4 <= total) {
            const tag = raw.slice(offset, offset + 2);
            const lenStr = raw.slice(offset + 2, offset + 4);
            if (!/^\d{2}$/.test(lenStr)) break;
            const len = parseInt(lenStr, 10);
            if (isNaN(len) || offset + 4 + len > total) break;
            const value = raw.slice(offset + 4, offset + 4 + len);
            result[tag] = value;
            offset += 4 + len;
        }
        return result;
    }

    function computeCRC16(input) {
        let crc = 0xFFFF;
        for (let i = 0; i < input.length; i++) {
            crc ^= (input.charCodeAt(i) & 0xFF) << 8;
            for (let b = 0; b < 8; b++) {
                if (crc & 0x8000) {
                    crc = ((crc << 1) ^ 0x1021) & 0xFFFF;
                } else {
                    crc = (crc << 1) & 0xFFFF;
                }
            }
        }
        return crc.toString(16).toUpperCase().padStart(4, "0");
    }

    function validateCRC(raw) {
        if (typeof raw !== "string" || raw.length < 12) return false;
        const crcTagIdx = raw.lastIndexOf("6304");
        if (crcTagIdx === -1 || crcTagIdx + 8 !== raw.length) return false;
        const payload = raw.slice(0, crcTagIdx + 4);
        const expected = raw.slice(crcTagIdx + 4).toUpperCase();
        return computeCRC16(payload) === expected;
    }

    function computeLuhnCheckDigit(digitsStr) {
        let sum = 0;
        let doubleDigit = true;
        for (let i = digitsStr.length - 1; i >= 0; i--) {
            let d = parseInt(digitsStr.charAt(i), 10);
            if (isNaN(d)) return "";
            if (doubleDigit) {
                d *= 2;
                if (d > 9) d -= 9;
            }
            sum += d;
            doubleDigit = !doubleDigit;
        }
        return String((10 - (sum % 10)) % 10);
    }

    function formatAcquirerPan(rawPan) {
        const digits = String(rawPan || "").replace(/\D+/g, "");
        if (!digits) return "";
        const withLuhn = digits.length === 18 ? (digits + computeLuhnCheckDigit(digits)) : digits;
        return withLuhn.replace(/(.{4})(?=.)/g, "$1-");
    }

    function resolveAcquirer(nns, domain) {
        if (nns && ACQUIRER_NNS_MAP[nns]) {
            return ACQUIRER_NNS_MAP[nns];
        }
        const upperDomain = String(domain || "").toUpperCase();
        const parts = upperDomain.split(".").filter(function (p) {
            return p && p !== "ID" && p !== "CO" && p !== "COM" && p !== "NET" && p !== "ORG" && p !== "WWW" && p !== "AC" && p !== "OR" && p !== "QRIS";
        });
        for (let i = 0; i < parts.length; i++) {
            const key = parts[i].replace(/[^A-Z0-9-]/g, "");
            if (ACQUIRER_DOMAIN_MAP[key]) {
                return ACQUIRER_DOMAIN_MAP[key];
            }
        }
        if (parts.length > 0) {
            const cleaned = parts[0].replace(/^BANK/, "").trim() || parts[0];
            const label = cleaned.replace(/[-_]+/g, " ");
            return {
                short: label,
                full: parts[0].startsWith("BANK") ? ("BANK " + label) : label
            };
        }
        return { short: "QRIS", full: "QRIS" };
    }

    function extractMerchantAccount(topLevel) {
        let primary = null;
        for (let tagNum = 26; tagNum <= 45; tagNum++) {
            const tagKey = String(tagNum);
            if (!topLevel[tagKey]) continue;
            const sub = parseTLV(topLevel[tagKey]);
            if (sub["00"] || sub["01"] || sub["02"]) {
                primary = {
                    tag: tagKey,
                    domain: sub["00"] || "",
                    pan: sub["01"] || "",
                    merchantId: sub["02"] || "",
                    criteria: sub["03"] || ""
                };
                if ((sub["01"] || "").startsWith("9360") || (sub["00"] || "").toUpperCase().includes("ID.")) {
                    break;
                }
            }
        }
        return primary;
    }

    function parse(rawInput) {
        const raw = String(rawInput || "").trim();
        if (!raw || raw.length < 20 || !raw.startsWith("0002")) {
            return { valid: false, error: "Kode QR bukan format QRIS EMVCo yang valid." };
        }

        const top = parseTLV(raw);
        if (!top["00"] || !top["59"]) {
            return { valid: false, error: "Data merchant QRIS tidak ditemukan." };
        }

        const crcValid = validateCRC(raw);
        const merchantAcc = extractMerchantAccount(top);
        const national = top["51"] ? parseTLV(top["51"]) : {};
        const additional = top["62"] ? parseTLV(top["62"]) : {};

        const rawPan = merchantAcc && merchantAcc.pan ? merchantAcc.pan : "";
        const nns = rawPan.length >= 8 ? rawPan.slice(0, 8) : "";
        const domain = merchantAcc ? merchantAcc.domain : (national["00"] || "");
        const acquirerInfo = resolveAcquirer(nns, domain);
        const formattedPan = formatAcquirerPan(rawPan) || (national["02"] || "");

        const rawAmount = top["54"] ? parseFloat(top["54"]) : 0;
        const amount = !isNaN(rawAmount) && rawAmount > 0 ? Math.round(rawAmount) : 0;

        const merchantName = (top["59"] || "").trim();
        const merchantCity = (top["60"] || "INDONESIA").trim();
        const terminalId = (additional["07"] || "A01").trim();

        return {
            valid: true,
            crcValid: crcValid,
            raw: raw,
            version: top["00"] || "01",
            pointOfInitiation: top["01"] || "11",
            isDynamic: top["01"] === "12",
            acquirerTag: merchantAcc ? merchantAcc.tag : "51",
            acquirerShort: acquirerInfo.short,
            acquirerFull: acquirerInfo.full,
            acquirerDomain: domain,
            nns: nns,
            merchantPanRaw: rawPan,
            merchantPanFormatted: formattedPan,
            merchantId: merchantAcc ? merchantAcc.merchantId : "",
            criteria: (merchantAcc && merchantAcc.criteria) || national["03"] || "",
            nmid: national["02"] || "",
            mcc: top["52"] || "",
            currency: top["53"] || "360",
            amount: amount,
            countryCode: top["58"] || "ID",
            merchantName: merchantName,
            merchantCity: merchantCity,
            postalCode: top["61"] || "",
            terminalId: terminalId,
            billNumber: additional["01"] || "",
            referenceLabel: additional["05"] || ""
        };
    }

    function saveSessionQRIS(parsed) {
        try {
            sessionStorage.setItem("seabank_last_qris", JSON.stringify(parsed));
        } catch (e) { }
    }

    function getSessionQRIS() {
        try {
            const raw = sessionStorage.getItem("seabank_last_qris");
            if (raw) return JSON.parse(raw);
        } catch (e) { }
        return null;
    }

    function buildTransferUrl(parsed) {
        if (!parsed || !parsed.valid) return "transfer.html?mode=qris";
        saveSessionQRIS(parsed);
        const params = new URLSearchParams();
        params.set("mode", "qris");
        params.set("name", parsed.merchantName);
        params.set("city", parsed.merchantCity);
        params.set("bank", parsed.acquirerShort);
        params.set("acquirerFull", parsed.acquirerFull);
        params.set("acc", parsed.merchantPanFormatted || parsed.nmid || "");
        params.set("terminal", parsed.terminalId || "A01");
        if (parsed.nmid) params.set("nmid", parsed.nmid);
        if (parsed.amount > 0) params.set("amount", String(parsed.amount));
        return "transfer.html?" + params.toString();
    }

    return {
        parseTLV: parseTLV,
        computeCRC16: computeCRC16,
        validateCRC: validateCRC,
        computeLuhnCheckDigit: computeLuhnCheckDigit,
        formatAcquirerPan: formatAcquirerPan,
        resolveAcquirer: resolveAcquirer,
        parse: parse,
        saveSessionQRIS: saveSessionQRIS,
        getSessionQRIS: getSessionQRIS,
        buildTransferUrl: buildTransferUrl
    };
})();
