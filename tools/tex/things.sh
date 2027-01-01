#!/bin/sh
# fetches the eight Higgsfield pictures and bakes them below the scans.   things.sh <work folder>
set -e; H=$(cd "$(dirname "$0")" && pwd); W=$1; mkdir -p "$W/scans" "$W/hf"; U=https://d8j0ntlcm91z4.cloudfront.net/user_3GDuyXYonv4HwCfxhliYVuld4UB/hf_20270101
for p in kegs:024236_eda6b5b9-5c4d-493d-a841-c947e5a42b89 noren:024237_539d3455-acdb-400a-b73c-7b1e79dd485c rooms:024507_8904876e-eed3-430f-835d-d420757cbae7 goods:024506_57026efe-f80f-46df-ad8f-2acc6dcff6af gold:024703_ed82fb34-f404-4698-a641-9855259f6f7e frieze:024704_d7008e41-7999-4fcc-b1a6-e1668aa68ec0 granite:024918_b753c1e3-65ab-4ea8-9eb9-9f44fa55d899 gravel:024919_cf3be992-6cb7-43d8-856e-27164053107d; do [ -s "$W/hf/${p%%:*}.png" ] || curl -sf -o "$W/hf/${p%%:*}.png" "${U}_${p#*:}.png"; done
python3 -I "$H/arch.py" "$W/scans" "$H/../.."; python3 -I "$H/things.py" "$W/hf" "$H/../.."
