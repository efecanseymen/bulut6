const { mdToPdf } = require('md-to-pdf');
const fs = require('fs');

(async () => {
    try {
        console.log("PDF dönüştürülüyor...");
        const pdf = await mdToPdf({ path: 'rapor.md' }, { dest: 'EfeCanSeymen_23291006_Rapor.pdf' });
        console.log("PDF başarıyla oluşturuldu!");
    } catch (err) {
        console.error("Hata oluştu:", err);
    }
})();
