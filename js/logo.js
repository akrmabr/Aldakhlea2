/* شعار افتراضي محايد؛ تستبدله المؤسسة بشعارها من الإعدادات */
const DEFAULT_LOGO_DATA='data:image/svg+xml,%3Csvg xmlns=%22http://www.w3.org/2000/svg%22 viewBox=%220 0 128 128%22%3E%3Crect width=%22128%22 height=%22128%22 rx=%2224%22 fill=%22%23edf2f7%22/%3E%3Cpath d=%22M24 108V48l40-26 40 26v60H24Z%22 fill=%22none%22 stroke=%22%233b5875%22 stroke-width=%226%22 stroke-linejoin=%22round%22/%3E%3Cpath d=%22M48 108V78h32v30M42 58h8m28 0h8m-44 16h8m28 0h8%22 fill=%22none%22 stroke=%22%233b5875%22 stroke-width=%226%22 stroke-linecap=%22round%22/%3E%3C/svg%3E';
let LOGO_DATA=DEFAULT_LOGO_DATA;
function setBrandLogo(data){LOGO_DATA=data||DEFAULT_LOGO_DATA;}
