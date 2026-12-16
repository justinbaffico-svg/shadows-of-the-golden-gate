# Step 3.5 art status and generation record

Built-in image generation was used. Existing portrait files were viewed and supplied as reference images for every named character. No dialogue text is baked into the pictures.

## Supplied assets

- Four C1 storyboards in `public/assets/art/storyboards/`: P01 desk/envelope, P02 fog over the Painted Ladies, P03 autonomous taxi, P04 Victorian gate. Final WebP dimensions are 2560 × 1440 (generated at 1672 × 941, resized for delivery). These are stylized illustrations, not geographic reconstruction. Gate number 714 is intentionally left to the UI; the bible prohibits baked text.
- Nine true-alpha WebP standees in `public/assets/art/standees/`: the kneeling Victorian suspect (1086 × 1448), standing Victorian suspect, Presidio curator with folio, Wharf captain with rope, Palace founder, Cable mechanic with rag, client in a sling, hooded slicker, and 1907 prowler (the latter eight 1024 × 1536).
- Every one of the 21 registered standee poses resolves to a painted full-body asset. Twelve poses temporarily reuse another pose of the **same** character; each reuse is explicit in `STANDEE_MANIFEST.sourcePose`. These do not claim distinct soaked, locked, cellar, or epilogue animation. The original C1 kneeling pose is distinct.

## Remaining art placeholders

Seventeen storyboard IDs (P05–P21) use the accessible neutral fog fallback. P08 also has pending day/night variants, and P10 pending monochrome/color variants. Their registry entries remain `available: false`. No standee is left as fog under normal asset loading, though the runtime fog fallback remains for actual load failures. Missing art never changes story progress.

## Prompt set

Shared storyboard direction: one painterly realistic classic point-and-click mystery scene, 16:9, cool San Francisco fog against warm amber gaslight, brush texture, central letterbox/mobile-safe subjects, no lettering/logos/borders. Scene requests were respectively rainy detective desk with cream envelope/notebook/magnifier; elevated Painted Ladies with fog and skyline; white roof-LiDAR robotaxi cresting Steiner Street; wrought-iron Queen Anne gate with police tape and gaslit porch.

Shared standee direction: preserve exact reference identity, face, hair, clothing and painterly style; three-quarter frontal full body with both shoes, small margin, genuine transparent background, no scene, frame, text, ground or cast shadow. Pose requests: kneel holding spirit level; stand holding spirit level; curator holding archival folio; captain holding rope; founder making a keynote gesture; elderly mechanic clutching grease rag; historian in medical sling. The anonymous slicker and 1907 prowler have fully hidden faces and minimal blue-gray edge lighting.

Per-character world heights are explicit in `STANDEE_MANIFEST` (1.68–1.88 m); the kneeling pose is 1.30 m. The plane's aspect matches the source image. Each character uses one alpha-tested textured quad, no cast shadow, plus a shared single-draw instanced batch for soft contact decals. Tier caps are 3/5/6 and include cinematic-only characters.
