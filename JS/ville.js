// ========================
// 📍 AUTOCOMPLÉTION VILLES
// ========================

function initAutocompletionVille(inputId) {
    let input = document.getElementById(inputId);
    if (!input) return;

    let suggestionsBox = document.createElement("div");
    suggestionsBox.style.cssText = `
        position: absolute;
        top: 100%;
        left: 0;
        right: 0;
        background: #161616;
        border: 0.5px solid #e8457a44;
        border-radius: 10px;
        z-index: 9999;
        overflow: hidden;
        margin-top: 4px;
        display: none;
    `;

    let wrapper = document.createElement("div");
    wrapper.style.position = "relative";
    input.parentNode.insertBefore(wrapper, input);
    wrapper.appendChild(input);
    wrapper.appendChild(suggestionsBox);

    let timeout = null;

    input.addEventListener("input", () => {
        clearTimeout(timeout);
        let val = input.value.trim();

        if (val.length < 2) {
            suggestionsBox.style.display = "none";
            return;
        }

        timeout = setTimeout(async () => {
            try {
                let res = await fetch(`https://geo.api.gouv.fr/communes?nom=${encodeURIComponent(val)}&fields=nom,codesPostaux&boost=population&limit=6`);
                let data = await res.json();

                suggestionsBox.innerHTML = "";

                if (data.length === 0) {
                    suggestionsBox.style.display = "none";
                    return;
                }

                data.forEach(ville => {
                    let item = document.createElement("div");
                    item.style.cssText = `
                        padding: 10px 14px;
                        font-size: 13px;
                        color: #888;
                        cursor: pointer;
                        border-bottom: 0.5px solid #ffffff08;
                        transition: background 0.15s, color 0.15s;
                        font-family: Inter, sans-serif;
                    `;
                    item.textContent = `${ville.nom} (${ville.codesPostaux[0] || ""})`;

                    item.addEventListener("mouseenter", () => {
                        item.style.background = "#1e1e1e";
                        item.style.color = "#fff";
                    });
                    item.addEventListener("mouseleave", () => {
                        item.style.background = "transparent";
                        item.style.color = "#888";
                    });

                    item.addEventListener("mousedown", (e) => {
                        e.preventDefault();
                        input.value = ville.nom;
                        suggestionsBox.style.display = "none";
                    });

                    suggestionsBox.appendChild(item);
                });

                suggestionsBox.style.display = "block";

            } catch (err) {
                suggestionsBox.style.display = "none";
            }
        }, 300);
    });

    input.addEventListener("blur", () => {
        setTimeout(() => suggestionsBox.style.display = "none", 200);
    });

    input.addEventListener("focus", () => {
        if (input.value.length >= 2 && suggestionsBox.children.length > 0) {
            suggestionsBox.style.display = "block";
        }
    });
}