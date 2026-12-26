// Момент контакта — доля клипа. Поза: смещение XYZ в метрах и углы XYZ в радианах.
export const MOTION = {
  file: { duration:.35, contact:.34, draw:[.04,-.03,.12,.12,-.1,-.28],
    strike:[-.24,.11,-.26,-1.3,.16,.48], follow:[-.29,.06,-.18,-1.48,.13,.67] },
  sword: { duration:.58, contact:.42, draw:[.16,.13,.08,.28,-.38,-1.12],
    strike:[-.29,.16,-.18,-1.28,.39,.45], follow:[-.62,.025,-.03,-1.38,.66,1.3] },
  katana: { duration:.345, contact:.33, draw:[.21,.06,.08,.16,-.2,-1.41],
    strike:[-.31,.19,-.12,-1.25,.25,.81], follow:[-.71,.13,.015,-1.2,.73,1.54] },
  hammer: { duration:.86, contact:.49, draw:[.04,.42,.125,.79,-.08,-.43],
    strike:[-.27,.17,-.2,-1.22,.14,.12], follow:[-.35,-.07,-.12,-1.69,.06,.21] },
  gun: { duration:.43, contact:.08, draw:[0,0,0,0,0,0],
    strike:[.01,.082,.14,.35,.04,-.12], follow:[.014,-.025,.032,-.06,.02,.055] },
};
export const SPARK_LIMIT = 192;

export const PARRY = {
  cost:12, window:.28, cooldown:.92, arc:112,
  stagger:1.04, counter:1.25, multiplier:1.8, grace:.22,
};
