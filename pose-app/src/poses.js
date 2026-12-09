// The pose library. Body frame: the figure faces +z (the camera), its left is +x.
// Angles in degrees: [pitch (+ leans forward), yaw (+ turns toward its left), roll (+ tilts toward its right)].
// Lengths in metres of a 1.8 m reference figure (scaled to each model).
const sideL = { pole: [1, -0.1, -0.5] }, sideR = { pole: [-1, -0.1, -0.5] };
// folded arms: the right forearm lies over the left, hands tucked under the opposite biceps
const CROSS = (w = 1) => ({
  armL: { at: 'chest', off: [-0.12 * w, -0.13, -0.01], pole: [0.2, -1, 0.5], fingers: 'soft' },
  armR: { at: 'chest', off: [0.12 * w, -0.08, 0.02], pole: [-0.2, -1, 0.7], fingers: 'soft' }
});

export const POSES = [
  /* ---------------- women ---------------- */
  {
    id: 'w-hip', cat: 'women', name: 'יד על המותן', level: 1,
    tips: ['העבירי את המשקל לרגל אחת', 'יד אחת על המותן, המרפק פונה הצידה', 'רגל שנייה רפויה, ברך מעט פנימה', 'סנטר מעט למטה, כתפיים רפויות'],
    figures: [{ model: 'f', pose: {
      shift: [-0.03, 0], pelvis: [0, -8, -9], spine: [0, 6, 10], neck: [4, 8, -7],
      legR: { foot: [-0.08, 0.0], yaw: 12 }, legL: { foot: [0.02, 0.1], yaw: 18, toe: 12, pole: [-0.3, 0, 1] },
      armL: { at: 'waistL', off: [0.03, -0.02, 0.02], ...sideL, wrist: [0, -15, 0] },
      armR: { rel: [-0.07, -0.44, 0.06], pole: [-0.3, -0.3, -1], fingers: 'soft' }
    } }]
  },
  {
    id: 'w-hair', cat: 'women', name: 'יד בשיער', level: 1,
    tips: ['הרימי יד אחת אל השיער, המרפק גבוה ופתוח', 'הטי מעט את הראש לכיוון היד', 'הפני את הגוף מעט הצידה', 'יד שנייה רפויה לאורך הגוף'],
    figures: [{ model: 'f', pose: {
      pelvis: [0, -15, -8], spine: [0, 8, 8], neck: [4, 12, 10],
      legR: { foot: [-0.08, -0.02], yaw: 20 }, legL: { foot: [0.06, 0.12], yaw: 25, toe: 10, pole: [-0.3, 0, 1] },
      armL: { at: 'hairL', off: [0.02, -0.03, -0.04], pole: [0.8, 0.5, -0.3], wrist: [10, 0, 0], fingers: 'relaxed' },
      armR: { rel: [-0.1, -0.44, 0.04], pole: [-0.3, -0.3, -1], fingers: 'soft' }
    } }]
  },
  {
    id: 'w-shoulder', cat: 'women', name: 'מבט מעבר לכתף', level: 2,
    tips: ['עמדי עם הגב חצי מופנה למצלמה', 'סובבי רק את הראש והכתפיים אל העדשה', 'משקל על הרגל האחורית', 'יד אחת נחה על המותן'],
    figures: [{ model: 'f', turn: 100, pose: {
      pelvis: [0, 0, -2], spine: [0, -10, 4], neck: [0, -74, 4],
      legR: { foot: [-0.07, 0], yaw: 10 }, legL: { foot: [0.03, 0.07], yaw: 16, toe: 15, pole: [-0.3, 0, 1] },
      armR: { at: 'hipR', off: [0.025, 0.01, 0.0], pole: [-1, 0, -0.3], fingers: 'soft' }
    } }]
  },
  {
    id: 'w-walk', cat: 'women', name: 'הליכה לעבר המצלמה', level: 2,
    tips: ['צעדי לאט לכיוון המצלמה', 'רגל אחת מקדימה, העקב האחורי מורם', 'ידיים זזות בטבעיות', 'מבט ישר לעדשה או מעט הצידה'],
    figures: [{ model: 'f', pose: {
      drop: 0.035, pelvis: [0, 10, 5], spine: [-2, -12, -4], neck: [2, 4, 0],
      legL: { foot: [0.0, 0.19], yaw: 8 }, legR: { foot: [-0.01, -0.2], yaw: 5, toe: 40, pole: [0, -0.2, 1] },
      armL: { rel: [0.07, -0.42, -0.2], pole: [0.2, -0.2, -1], fingers: 'soft' }, armR: { rel: [-0.1, -0.4, 0.22], pole: [-0.3, -0.5, -1], fingers: 'soft' }
    } }]
  },
  {
    id: 'w-crossed', cat: 'women', name: 'רגליים משוכלות', level: 1,
    tips: ['שכלי רגל אחת מול השנייה', 'המשקל על הרגל האחורית', 'ידיים רפויות, אחת נוגעת בירך', 'כתפיים לאחור, צוואר ארוך'],
    figures: [{ model: 'f', pose: {
      pelvis: [0, -10, -3], spine: [0, 6, 4], neck: [3, 10, -6],
      legR: { foot: [-0.06, -0.02], yaw: 15 }, legL: { foot: [-0.18, 0.12], yaw: -5, toe: 18, pole: [-0.4, 0, 1] },
      armL: { at: 'pocketL', off: [0.01, 0.02, 0.0], pole: [0.6, -0.2, -0.8], fingers: 'soft' }
    } }]
  },
  {
    id: 'w-think', cat: 'women', name: 'יד מתחת לסנטר', level: 1,
    tips: ['יד אחת חוצה את הגוף ותומכת במרפק', 'יד שנייה עולה בעדינות אל הסנטר', 'אצבעות רכות, לא אגרוף', 'מבט רך לעדשה'],
    figures: [{ model: 'f', pose: {
      pelvis: [0, -12, -3], spine: [3, 8, 3], neck: [6, 6, 8],
      legR: { foot: [-0.08, 0], yaw: 15 }, legL: { foot: [0.06, 0.1], yaw: 20, toe: 10 },
      armR: { at: 'chin', off: [0.0, -0.05, 0.04], pole: [-0.2, -1, 0.6], wrist: [-20, 0, 0], fingers: 'soft' },
      armL: { at: 'elbowR', off: [0.03, -0.02, 0.0], pole: [0.5, -1, -0.3], wrist: [30, 0, 0], fingers: 'soft' }
    } }]
  },
  {
    id: 'w-behind-head', cat: 'women', name: 'ידיים מאחורי הראש', level: 2,
    tips: ['הרימי את שתי הידיים אל העורף', 'מרפקים פתוחים לצדדים', 'הטי את האגן לצד אחד', 'עיניים חצי עצומות, פנים רגועות'],
    figures: [{ model: 'f', pose: {
      shift: [0.03, 0], pelvis: [0, 6, 6], spine: [0, -4, -8], neck: [-4, -6, 6],
      legL: { foot: [0.06, 0], yaw: 12 }, legR: { foot: [-0.04, 0.12], yaw: 18, toe: 20, pole: [0.3, 0, 1] },
      armL: { at: 'napeL', off: [0.01, 0.04, -0.02], pole: [1, 0.3, -0.4], fingers: 'soft' },
      armR: { at: 'napeR', off: [-0.01, 0.04, -0.02], pole: [-1, 0.3, -0.4], fingers: 'soft' }
    } }]
  },
  {
    id: 'w-sit', cat: 'women', name: 'ישיבה על הרצפה', level: 2,
    tips: ['שבי על הרצפה עם ברכיים מורמות', 'נשעני לאחור על יד אחת', 'יד שנייה נחה על הברך', 'הטי את הראש מעט ותני חיוך רך'],
    figures: [{ model: 'f', pose: {
      drop: 0.86, shift: [0, -0.04], pelvis: [-6, -25, 0], spine: [-4, 18, 3], neck: [6, 12, 8],
      legL: { foot: [0.02, 0.48], yaw: 10, pole: [-0.3, 1, 0.3] }, legR: { foot: [-0.1, 0.42], yaw: 5, pole: [-0.4, 1, 0.3] },
      armR: { pt: [-0.24, 0.12, -0.17], pole: [-0.3, 0.2, -1], wrist: [10, 0, 0], fingers: 'open' },
      armL: { at: 'kneeL', off: [0.0, -0.035, 0.03], pole: [0.7, -0.4, -0.5], wrist: [-10, 0, 0], fingers: 'relaxed' }
    } }]
  },
  {
    id: 'w-kneel', cat: 'women', name: 'כריעה על ברך', level: 3,
    tips: ['רדי על ברך אחת', 'הרגל הקדמית בזווית ישרה', 'יד אחת נחה על הברך הקדמית', 'יד שנייה על המותן, גב ישר'],
    figures: [{ model: 'f', pose: {
      drop: 0.5, shift: [0, -0.06], pelvis: [0, -10, 0], spine: [6, 6, 0], neck: [2, 6, 4],
      legL: { foot: [0.12, 0.42], yaw: 10, pole: [0.1, 0, 1] }, legR: { footW: null, foot: [-0.1, -0.32], lift: 0.02, toe: -40, toeBend: 0, pole: [0, -1, 0.3] },
      armL: { at: 'kneeL', off: [0.0, 0.0, 0.02], pole: [0.5, -0.3, -0.8], fingers: 'relaxed' },
      armR: { at: 'hipR', off: [-0.03, 0.0, 0.03], ...sideR }
    } }]
  },
  {
    id: 'w-profile', cat: 'women', name: 'צדודית אלגנטית', level: 1,
    tips: ['עמדי בצד למצלמה', 'רגל קרובה למצלמה מעט מקדימה ועל קצות האצבעות', 'כתפיים לאחור, חזה פתוח', 'סובבי מעט את הסנטר אל העדשה'],
    figures: [{ model: 'f', turn: 80, pose: {
      pelvis: [0, 0, -2], spine: [-3, -10, 2], neck: [0, -25, 0],
      legR: { foot: [-0.08, -0.02], yaw: 8 }, legL: { foot: [0.04, 0.12], yaw: 5, toe: 35, pole: [0, 0, 1] },
      armL: { rel: [0.02, -0.46, -0.1], pole: [0.2, -0.2, -1], fingers: 'soft' },
      armR: { at: 'pocketR', off: [-0.01, 0.04, 0.0], pole: [-0.5, -0.2, -0.8], fingers: 'soft' }
    } }]
  },
  {
    id: 'w-back-hands', cat: 'women', name: 'ידיים מאחורי הגב', level: 1,
    tips: ['שלבי ידיים מאחורי הגב', 'כתפיים לאחור וחזה פתוח', 'סובבי מעט את הגוף', 'חיוך קטן, מבט לעדשה'],
    figures: [{ model: 'f', pose: {
      pelvis: [0, -12, -3], spine: [-4, 6, 3], neck: [2, 10, -5],
      legR: { foot: [-0.08, 0], yaw: 12 }, legL: { foot: [0.06, 0.1], yaw: 16, toe: 10 },
      armL: { at: 'lowBack', off: [0.0, -0.1, 0.01], pole: [0.4, -0.3, -0.9], fingers: 'soft' },
      armR: { at: 'lowBack', off: [0.0, -0.12, 0.0], pole: [-0.4, -0.3, -0.9], fingers: 'soft' }
    } }]
  },
  {
    id: 'w-joy', cat: 'women', name: 'ידיים למעלה בשמחה', level: 1,
    tips: ['הרימי את שתי הידיים מעלה', 'פתחי את הכפות', 'קפצי או עמדי על קצות האצבעות', 'חיוך גדול!'],
    figures: [{ model: 'f', pose: {
      spine: [-3, 0, 0], neck: [-8, 0, 3],
      legL: { foot: [0.1, 0.02], yaw: 10, toe: 12, pole: [0.1, 0, 1] }, legR: { foot: [-0.1, 0.02], yaw: 10, toe: 12, pole: [-0.1, 0, 1] },
      armL: { rel: [0.32, 0.42, 0.08], pole: [0.4, 0, -1], wrist: [0, 0, 60], fingers: 'open' }, armR: { rel: [-0.32, 0.42, 0.08], pole: [-0.4, 0, -1], wrist: [0, 0, 60], fingers: 'open' }
    } }]
  },
  {
    id: 'w-ear', cat: 'women', name: 'נגיעה בעגיל', level: 1,
    tips: ['הביאי יד אחת אל האוזן', 'הטי את הראש מעט אל היד', 'המרפק צמוד יחסית לגוף', 'מבט מעט מעל העדשה'],
    figures: [{ model: 'f', pose: {
      pelvis: [0, 10, 3], spine: [2, -6, -4], neck: [2, -10, -10],
      legL: { foot: [0.08, 0], yaw: 12 }, legR: { foot: [-0.05, 0.1], yaw: 18, toe: 12, pole: [0.3, 0, 1] },
      armR: { at: 'earR', off: [-0.02, -0.02, 0.03], pole: [-0.3, -1, 0.6], fingers: 'soft' },
      armL: { at: 'hipL', off: [0.03, 0.0, 0.03], ...sideL }
    } }]
  },

  /* ---------------- men ---------------- */
  {
    id: 'm-arms', cat: 'men', name: 'ידיים משולבות', level: 1,
    tips: ['שלב ידיים על החזה', 'רגליים ברוחב הכתפיים', 'גב ישר, כתפיים לאחור', 'מבט בטוח לעדשה'],
    figures: [{ model: 'm', pose: {
      pelvis: [0, -10, 0], spine: [-2, 6, 0], neck: [2, 6, 0],
      legL: { foot: [0.14, 0.02], yaw: 15 }, legR: { foot: [-0.14, 0], yaw: 15 },
      ...CROSS()
    } }]
  },
  {
    id: 'm-pocket', cat: 'men', name: 'יד בכיס', level: 1,
    tips: ['יד אחת בכיס הקדמי', 'משקל על הרגל האחורית', 'יד שנייה רפויה', 'פנים לעדשה, גוף מעט הצידה'],
    figures: [{ model: 'm', pose: {
      pelvis: [0, -18, -3], spine: [0, 8, 3], neck: [0, 10, -3],
      legR: { foot: [-0.1, -0.02], yaw: 18 }, legL: { foot: [0.1, 0.12], yaw: 22, pole: [-0.2, 0, 1] },
      armL: { at: 'pocketL', off: [0.0, 0.0, 0.0], pole: [0.7, -0.3, -0.6], wrist: [0, -20, 0], fingers: 'soft' }
    } }]
  },
  {
    id: 'm-watch', cat: 'men', name: 'סידור השעון', level: 1,
    tips: ['הבא את הידיים לגובה המותן', 'יד אחת מסדרת את השעון או השרוול', 'מבט אל היד או הצידה', 'עמידה רפויה ומשקל על רגל אחת'],
    figures: [{ model: 'm', pose: {
      pelvis: [0, -14, -2], spine: [6, 8, 2], neck: [22, 10, 0],
      legR: { foot: [-0.1, 0], yaw: 15 }, legL: { foot: [0.1, 0.1], yaw: 20 },
      armL: { at: 'belly', off: [0.13, 0.1, 0.02], pole: [0.5, -1, -0.3], wrist: [0, 0, -40], fingers: 'soft' },
      armR: { at: 'handL', off: [-0.05, 0.01, 0.0], pole: [-0.3, -1, 0.2], fingers: 'soft' }
    } }]
  },
  {
    id: 'm-squat', cat: 'men', name: 'כריעה עם מרפקים על הברכיים', level: 2,
    tips: ['רד לכריעה נמוכה', 'מרפקים נחים על הברכיים', 'ידיים משולבות קלות באמצע', 'מבט ישר לעדשה'],
    figures: [{ model: 'm', pose: {
      drop: 0.55, shift: [0, -0.14], pelvis: [30, 0, 0], spine: [32, 0, 0], neck: [-48, 0, 0],
      legL: { foot: [0.16, 0.12], yaw: 20, toe: 20, pole: [0.35, 0, 1] }, legR: { foot: [-0.16, 0.12], yaw: 20, toe: 20, pole: [-0.35, 0, 1] },
      armR: { at: 'kneeR', off: [0.14, -0.08, 0.09], pole: [-0.3, -1, 0.1], wrist: [0, 0, 40], fingers: 'soft' },
      armL: { at: 'handR', off: [0.03, 0.03, 0.0], pole: [0.3, -1, 0.1], wrist: [0, 0, -40], fingers: 'soft' }
    } }]
  },
  {
    id: 'm-walk', cat: 'men', name: 'הליכה בביטחון', level: 2,
    tips: ['צעד לכיוון המצלמה', 'עקב אחורי מורם', 'יד אחת בכיס, השנייה חופשית', 'מבט מעט הצידה'],
    figures: [{ model: 'm', pose: {
      drop: 0.035, pelvis: [0, 6, 0], spine: [-2, -6, 0], neck: [0, -18, 0],
      legL: { foot: [0.06, 0.22], yaw: 8 }, legR: { foot: [-0.07, -0.22], yaw: 6, toe: 40, pole: [0, -0.2, 1] },
      armL: { at: 'pocketL', off: [0.0, 0.0, 0.0], pole: [0.7, -0.3, -0.6], fingers: 'soft' },
      armR: { rel: [-0.12, -0.46, 0.22], pole: [-0.3, -0.5, -1], fingers: 'soft' }
    } }]
  },
  {
    id: 'm-think', cat: 'men', name: 'יד על הסנטר', level: 1,
    tips: ['יד אחת חוצה את הגוף ותומכת במרפק', 'יד שנייה עולה אל הסנטר', 'אצבעות רפויות, לא אגרוף', 'מבט מהורהר הצידה או לעדשה'],
    figures: [{ model: 'm', pose: {
      pelvis: [0, -12, -2], spine: [3, 8, 2], neck: [4, -10, 4],
      legR: { foot: [-0.12, 0], yaw: 15 }, legL: { foot: [0.1, 0.08], yaw: 20 },
      armR: { at: 'chin', off: [0.0, -0.05, 0.04], pole: [-0.2, -1, 0.6], wrist: [-20, 0, 0], fingers: 'soft' },
      armL: { at: 'elbowR', off: [0.03, -0.02, 0.0], pole: [0.5, -1, -0.3], wrist: [30, 0, 0], fingers: 'soft' }
    } }]
  },
  {
    id: 'm-nape', cat: 'men', name: 'יד על העורף', level: 1,
    tips: ['הנח יד אחת על העורף', 'מרפק מורם קדימה', 'הטה את הראש מעט', 'חיוך מבויש וטבעי'],
    figures: [{ model: 'm', pose: {
      pelvis: [0, -10, -3], spine: [2, 6, 3], neck: [6, 8, 6],
      legR: { foot: [-0.1, 0], yaw: 15 }, legL: { foot: [0.1, 0.1], yaw: 18 },
      armR: { at: 'napeR', off: [0.05, -0.02, -0.02], pole: [-1, 0.0, 0.5], wrist: [45, 30, 0], fingers: 'soft' },
      armL: { at: 'pocketL', off: [0.0, 0.0, 0.0], pole: [0.7, -0.3, -0.6], fingers: 'soft' }
    } }]
  },
  {
    id: 'm-sit', cat: 'men', name: 'ישיבה עם ברך מורמת', level: 2,
    tips: ['שב על הרצפה', 'ברך אחת מורמת, הרגל השנייה מקופלת', 'זרוע נחה על הברך המורמת', 'יד שנייה נשענת מאחור'],
    figures: [{ model: 'm', pose: {
      drop: 0.88, shift: [0, -0.04], pelvis: [-10, -8, 0], spine: [8, 6, 0], neck: [2, 6, 0],
      legL: { foot: [0.14, 0.42], yaw: 5, pole: [0.1, 0.4, 1] }, legR: { foot: [0.0, 0.48], yaw: -60, pole: [-0.8, 0.5, 0.2] },
      armL: { at: 'kneeL', off: [0.0, -0.08, 0.07], pole: [0.6, -0.5, -0.6], fingers: 'relaxed' },
      armR: { pt: [-0.34, 0.15, -0.16], pole: [-0.2, 0, -1], wrist: [10, 0, 0], fingers: 'open' }
    } }]
  },
  {
    id: 'm-side', cat: 'men', name: 'מבט לצד', level: 1,
    tips: ['עמוד בזווית למצלמה', 'שתי ידיים בכיסים', 'הסתכל אל האופק, לא לעדשה', 'כתפיים רפויות'],
    figures: [{ model: 'm', turn: 30, pose: {
      pelvis: [0, 0, -2], spine: [-3, -6, 2], neck: [0, 40, 0],
      legR: { foot: [-0.12, 0], yaw: 15 }, legL: { foot: [0.1, 0.06], yaw: 15 },
      armL: { at: 'pocketL', off: [0.03, 0.0, -0.01], pole: [0.7, -0.3, -0.6], fingers: 'soft' },
      armR: { at: 'pocketR', off: [-0.03, 0.0, -0.01], pole: [-0.7, -0.3, -0.6], fingers: 'soft' }
    } }]
  },

  /* ---------------- couples ---------------- */
  {
    id: 'c-back-hug', cat: 'couples', name: 'חיבוק מאחור', level: 1,
    tips: ['הוא עומד צמוד מאחוריה ומחבק את המותניים', 'היא מניחה את הידיים על ידיו', 'הוא מעט בצד, הפנים שלו ליד ראשה', 'שניכם מביטים למצלמה ומחייכים'],
    figures: [
      { model: 'm', at: [-0.12, -0.1], partner: 1, pose: { pelvis: [0, 4, 0], spine: [5, 0, 0], neck: [4, 25, -4],
        legL: { foot: [0.14, 0], yaw: 12 }, legR: { foot: [-0.12, 0], yaw: 12 },
        armL: { at: 'p.belly', off: [0.05, 0.0, 0.03], pole: [0.8, -0.4, -0.4], wrist: [0, 0, -20], fingers: 'soft' }, armR: { at: 'p.belly', off: [-0.06, -0.03, 0.03], pole: [-0.8, -0.4, -0.4], wrist: [0, 0, 20], fingers: 'soft' } } },
      { model: 'f', at: [0.02, 0.1], partner: 0, pose: { pelvis: [0, -8, 2], spine: [-3, 6, -3], neck: [0, 6, -6],
        legL: { foot: [0.1, 0.02], yaw: 15 }, legR: { foot: [-0.07, 0.03], yaw: 12, toe: 12 },
        armL: { at: 'p.handL', off: [0.0, 0.02, 0.035], pole: [0.8, -0.6, -0.1], fingers: 'soft' }, armR: { at: 'p.handR', off: [0.0, 0.02, 0.035], pole: [-0.8, -0.6, -0.1], fingers: 'soft' } } }
    ]
  },
  {
    id: 'c-forehead', cat: 'couples', name: 'מצח אל מצח', level: 1,
    tips: ['עמדו פנים אל פנים, קרוב', 'הצמידו מצחים בעדינות', 'הוא מחזיק במותניה, היא מניחה ידיים על החזה שלו', 'עיניים עצומות, רגע אינטימי'],
    figures: [
      { model: 'm', at: [0.2, 0], turn: -90, partner: 1, pose: { spine: [12, 0, 0], neck: [26, 0, 0],
        legL: { foot: [0.1, -0.02], yaw: 8 }, legR: { foot: [-0.1, 0.02], yaw: 8 },
        armL: { w: [-0.2, 1.0, 0.115], pole: [1.2, -0.5, -0.1], fingers: 'soft' }, armR: { w: [-0.2, 1.0, -0.115], pole: [-1.2, -0.5, -0.1], fingers: 'soft' } } },
      { model: 'f', at: [-0.22, 0], turn: 90, partner: 0, pose: { spine: [6, 0, 0], neck: [4, 0, 0],
        legL: { foot: [0.07, -0.04], yaw: 8 }, legR: { foot: [-0.06, -0.13], yaw: 8, toe: 20 },
        armL: { at: 'p.chest', off: [-0.045, -0.03, 0.02], pole: [0.1, -1, -0.4], fingers: 'soft' }, armR: { at: 'p.chest', off: [0.045, -0.01, 0.02], pole: [-0.1, -1, -0.4], fingers: 'soft' } } }
    ]
  },
  {
    id: 'c-walk', cat: 'couples', name: 'הליכה יד ביד', level: 1,
    tips: ['לכו לכיוון המצלמה יד ביד', 'הביטו זה בזו וחייכו', 'צעדים קטנים ורגועים', 'הידיים החופשיות זזות בטבעיות'],
    figures: [
      { model: 'f', at: [-0.23, 0], pose: { drop: 0.03, pelvis: [0, 8, 3], spine: [0, -8, -2], neck: [0, 30, 0],
        legL: { foot: [0.02, 0.18], yaw: 6 }, legR: { foot: [-0.04, -0.18], yaw: 6, toe: 38 },
        armL: { w: [0.06, 0.85, 0.09], pole: [0.3, -0.4, -1], fingers: 'soft' }, armR: { rel: [-0.05, -0.4, 0.18], pole: [-0.3, -0.5, -1], fingers: 'soft' } } },
      { model: 'm', at: [0.23, 0], pose: { drop: 0.03, pelvis: [0, -8, -2], spine: [0, 8, 0], neck: [0, -30, 0],
        legR: { foot: [-0.04, 0.2], yaw: 6 }, legL: { foot: [0.05, -0.2], yaw: 6, toe: 38 },
        armR: { w: [0.06, 0.85, 0.09], pole: [-0.3, -0.4, -1], fingers: 'soft' }, armL: { rel: [0.04, -0.52, -0.1], pole: [0.05, 0, -1], fingers: 'soft' } } }
    ]
  },
  {
    id: 'c-twirl', cat: 'couples', name: 'סיבוב ריקוד', level: 2,
    tips: ['הוא מחזיק את ידה מעל ראשה', 'היא מסתובבת על קצות האצבעות', 'יד חופשית שלה פתוחה הצידה', 'צחוק אמיתי עושה את התמונה'],
    figures: [
      { model: 'f', at: [-0.25, 0.05], turn: 25, pose: { pelvis: [0, 25, 4], spine: [-4, -10, -6], neck: [-4, 0, -8],
        legL: { foot: [0.06, 0.02], yaw: 10, toe: 30 }, legR: { foot: [-0.09, -0.1], yaw: -10, toe: 35, pole: [0.3, 0, 1] },
        armL: { w: [-0.08, 1.66, 0.08], pole: [0.3, 0.2, -1], fingers: 'soft' }, armR: { rel: [-0.4, -0.12, 0.1], pole: [-0.2, -0.6, -0.8], fingers: 'open' } } },
      { model: 'm', at: [0.3, -0.05], turn: -25, partner: 0, pose: { spine: [0, 0, 6], neck: [8, 0, 0],
        legL: { foot: [0.12, 0], yaw: 12 }, legR: { foot: [-0.12, 0.05], yaw: 12 },
        armR: { w: [-0.08, 1.69, 0.08], pole: [-0.8, 0.2, -0.4], fingers: 'soft' }, armL: { at: 'hipL', off: [0.03, 0, 0.02], pole: [1, -0.1, -0.5] } } }
    ]
  },
  {
    id: 'c-hands', cat: 'couples', name: 'ידיים מחוברות', level: 1,
    tips: ['עמדו מול זה, רווח קטן ביניכם', 'החזיקו ידיים בגובה המותן', 'הביטו זה לזו בעיניים', 'משקל קדימה, קרבה'],
    figures: [
      { model: 'f', at: [-0.24, 0], turn: 80, pose: { spine: [2, 0, 0], neck: [-4, 0, 0],
        legL: { foot: [0.08, 0.02], yaw: 8 }, legR: { foot: [-0.06, -0.03], yaw: 8, toe: 15 },
        armL: { w: [-0.01, 0.98, -0.15], pole: [0.4, -1, -0.3], fingers: 'soft' }, armR: { w: [-0.01, 0.98, 0.15], pole: [-0.4, -1, -0.3], fingers: 'soft' } } },
      { model: 'm', at: [0.26, 0], turn: -80, pose: { spine: [6, 0, 0], neck: [8, 0, 0],
        legL: { foot: [0.1, 0], yaw: 8 }, legR: { foot: [-0.1, 0.02], yaw: 8 },
        armL: { w: [0.01, 0.98, 0.15], pole: [0.4, -1, -0.3], fingers: 'soft' }, armR: { w: [0.01, 0.98, -0.15], pole: [-0.4, -1, -0.3], fingers: 'soft' } } }
    ]
  },
  {
    id: 'c-kiss-forehead', cat: 'couples', name: 'נשיקה על המצח', level: 1,
    tips: ['היא נשענת על החזה שלו, יד על מותנו', 'הוא מנשק את מצחה', 'זרועו סביב גבה', 'עיניים עצומות, חיוך שקט'],
    figures: [
      { model: 'f', at: [-0.1, 0.06], turn: 40, pose: { shift: [0.03, 0], spine: [-4, 0, -8], neck: [-10, 0, -8],
        legL: { foot: [0.08, 0], yaw: 10 }, legR: { foot: [-0.06, 0.05], yaw: 12, toe: 15 },
        armL: { at: 'p.waistR', off: [0.0, 0.02, 0.03], pole: [0.3, -1, 0.3], fingers: 'soft' } } },
      { model: 'm', at: [0.14, -0.1], turn: -40, partner: 0, pose: { spine: [8, 0, 2], neck: [22, 0, 8],
        legL: { foot: [0.12, 0], yaw: 12 }, legR: { foot: [-0.1, 0.04], yaw: 12 },
        armR: { at: 'p.waistL', off: [0.02, 0.06, -0.06], pole: [-0.6, -0.4, -0.7], fingers: 'soft' } } }
    ]
  },
  {
    id: 'c-back-to-back', cat: 'couples', name: 'גב אל גב', level: 1,
    tips: ['עמדו גב אל גב', 'שלבו ידיים על החזה', 'סובבו את הראש לכיוון המצלמה', 'חיוך שובב'],
    figures: [
      { model: 'f', at: [-0.17, -0.02], turn: -45, pose: { relax: 'self', spine: [-3, 6, 0], neck: [0, 30, -4],
        legL: { foot: [0.08, 0], yaw: 8 }, legR: { foot: [-0.08, 0.02], yaw: 8, toe: 10 },
        ...CROSS(0.75) } },
      { model: 'm', at: [0.19, -0.02], turn: 45, pose: { relax: 'self', spine: [-3, -6, 0], neck: [0, -30, 0],
        legL: { foot: [0.12, 0], yaw: 10 }, legR: { foot: [-0.12, 0.02], yaw: 10 },
        ...CROSS() } }
    ]
  },
  {
    id: 'c-shoulder-lean', cat: 'couples', name: 'ראש על הכתף', level: 1,
    tips: ['עמדו צמודים זה לצד זו', 'היא מניחה את הראש על כתפו', 'הוא מחבק את מותניה', 'שניכם מביטים לעדשה'],
    figures: [
      { model: 'f', at: [-0.17, 0.05], turn: 10, pose: { shift: [0.03, 0], pelvis: [0, 0, 5], spine: [0, 0, -9], neck: [0, -6, -11],
        legL: { foot: [0.08, 0], yaw: 10 }, legR: { foot: [-0.06, 0.06], yaw: 12, toe: 15 },
        armL: { at: 'p.belly', off: [0.0, 0.03, 0.06], pole: [0.5, -1, 0], fingers: 'soft' },
        armR: { at: 'pocketR', off: [0.0, -0.02, 0.0], pole: [-0.6, -0.2, -0.8], fingers: 'soft' } } },
      { model: 'm', at: [0.17, -0.03], turn: -10, partner: 0, pose: { spine: [0, 0, 3], neck: [0, 0, 8],
        legL: { foot: [0.12, 0], yaw: 10 }, legR: { foot: [-0.1, 0.03], yaw: 10 },
        armR: { at: 'p.waistR', off: [-0.02, 0.0, -0.01], pole: [-0.5, -0.3, -0.8], fingers: 'soft' },
        armL: { rel: [0.06, -0.5, 0.05], pole: [0.3, -0.3, -1], fingers: 'soft' } } }
    ]
  }
];
