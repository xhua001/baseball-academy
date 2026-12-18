# 青春全垒打 · v4 美术生产手册

使用 `gpt-image-1` 分批制作 25 张立绘和 12 张横图。每个编号对应一张 PNG，标题就是原图文件名。所有提示词都已包含以下 Style Lock 前缀，整段复制即可。

> Modern Japanese-Chinese high school youth anime visual novel art style (inspired by Makoto Shinkai & Kyoto Animation), crisp clean dark-brown anime lineart, luminous cel-shading with soft sunlit rim lighting, expressive anime eyes, vibrant summer baseball academy palette, high detail, NO text, NO watermark, NO speech bubbles.

## 出图顺序

1. 在项目根目录新建 `raw_gpt_assets/`。每次生成一张图，直接保存到该目录，保留英文小写文件名。原图请另外备份。
2. 每位角色先通过文生图或附带旧头像生成 `normal`，要求 1024 × 1536 透明 PNG。旧头像只用作发型、五官、配色参考。确认头顶、发尾、手指和道具没有被裁掉，背景有真实透明通道。
3. 做其余四个表情时，每次都重新上传该角色的同一张 `normal`，使用图像编辑模式。支持蒙版时只选眉眼、面颊和嘴，保留镜框等遮挡物。不要把上一个表情作为下一个表情的底图。把五张图叠放切换，检查肩线、发饰、手指、服装和光向是否跳动。
4. 横图使用 1536 × 1024 不透明 PNG，或直接输出 16:9 横幅。前者居中裁切时上下各去掉 80 像素，人物的脸和关键道具要落在中间 80% 高度内。前七张横图附对应角色的常态立绘，合照按提示从左到右附五张立绘，空景无需参考。
5. 林小夏、苏知秋、白书瑶的第五幕沿用 `cg/cg_xiaoxia.webp`、`cg/cg_zhiqiu.webp`、`cg/cg_yuzhi.webp`。本批不覆盖这些文件。白书瑶新图使用 `shuyao`，温知夏和陆昭宁的立绘使用全名，横图分别简写为 `zhixia` 和 `zhaoning`。

## 立绘 · 01–25

**林小夏**　可附旧头像 `public/assets/manga/manager-xiaoxia.webp`。后四张均以 `xiaoxia_normal.png` 为编辑底图。

### 01 · `xiaoxia_normal.png` · 常态

```text
Modern Japanese-Chinese high school youth anime visual novel art style (inspired by Makoto Shinkai & Kyoto Animation), crisp clean dark-brown anime lineart, luminous cel-shading with soft sunlit rim lighting, expressive anime eyes, vibrant summer baseball academy palette, high detail, NO text, NO watermark, NO speech bubbles.
Create one original, age-appropriate waist-up standing sprite of Lin Xiaoxia, the energetic team manager, a 17-year-old Chinese high school student with a high side ponytail of warm brown hair tied in navy, bright brown eyes, a navy-and-white varsity jacket over a tangerine T-shirt and a silver whistle. Hold a dark clipboard with a lemon slice charm at mid-torso, shoulders squared to cheer, an eager closed-mouth grin. Slight three-quarter turn, centered at eye level, 8% clear headroom, hair and elbows inside frame, clean flat cut at waist aligned to bottom. 1024x1536 PNG with true alpha, clean edges, no backdrop, floor shadow or checkerboard.
```

### 02 · `xiaoxia_happy.png` · 开心

```text
Modern Japanese-Chinese high school youth anime visual novel art style (inspired by Makoto Shinkai & Kyoto Animation), crisp clean dark-brown anime lineart, luminous cel-shading with soft sunlit rim lighting, expressive anime eyes, vibrant summer baseball academy palette, high detail, NO text, NO watermark, NO speech bubbles.
Edit the attached normal portrait of Lin Xiaoxia, the energetic team manager. Change only her facial expression to a radiant open-eyed smile, lifted cheeks and a hint of upper teeth. Preserve her ponytail tie, whistle and lemon charm, every strand of hair, pose, shoulder line, hands, outfit, scale, lighting and framing. Keep all pixels outside her face identical to the original. Return one 1024x1536 transparent PNG with the original alpha silhouette.
```

### 03 · `xiaoxia_blush.png` · 害羞

```text
Modern Japanese-Chinese high school youth anime visual novel art style (inspired by Makoto Shinkai & Kyoto Animation), crisp clean dark-brown anime lineart, luminous cel-shading with soft sunlit rim lighting, expressive anime eyes, vibrant summer baseball academy palette, high detail, NO text, NO watermark, NO speech bubbles.
Edit the attached normal portrait of Lin Xiaoxia, the energetic team manager. Change only her facial expression to shy pink cheeks, eyes glancing slightly aside and a small embarrassed smile. Preserve her ponytail tie, whistle and lemon charm, every strand of hair, pose, shoulder line, hands, outfit, scale, lighting and framing. Keep all pixels outside her face identical to the original. Return one 1024x1536 transparent PNG with the original alpha silhouette.
```

### 04 · `xiaoxia_surprised.png` · 惊讶

```text
Modern Japanese-Chinese high school youth anime visual novel art style (inspired by Makoto Shinkai & Kyoto Animation), crisp clean dark-brown anime lineart, luminous cel-shading with soft sunlit rim lighting, expressive anime eyes, vibrant summer baseball academy palette, high detail, NO text, NO watermark, NO speech bubbles.
Edit the attached normal portrait of Lin Xiaoxia, the energetic team manager. Change only her facial expression to wide surprised eyes, eyebrows lifted and lips forming a small O. Preserve her ponytail tie, whistle and lemon charm, every strand of hair, pose, shoulder line, hands, outfit, scale, lighting and framing. Keep all pixels outside her face identical to the original. Return one 1024x1536 transparent PNG with the original alpha silhouette.
```

### 05 · `xiaoxia_tearful.png` · 感动

```text
Modern Japanese-Chinese high school youth anime visual novel art style (inspired by Makoto Shinkai & Kyoto Animation), crisp clean dark-brown anime lineart, luminous cel-shading with soft sunlit rim lighting, expressive anime eyes, vibrant summer baseball academy palette, high detail, NO text, NO watermark, NO speech bubbles.
Edit the attached normal portrait of Lin Xiaoxia, the energetic team manager. Change only her facial expression to glistening tears in the eyes and a trembling gentle smile, with no tears outside the face. Preserve her ponytail tie, whistle and lemon charm, every strand of hair, pose, shoulder line, hands, outfit, scale, lighting and framing. Keep all pixels outside her face identical to the original. Return one 1024x1536 transparent PNG with the original alpha silhouette.
```

**苏知秋**　可附旧头像 `public/assets/manga/manager-zhiqiu.webp`。后四张均以 `zhiqiu_normal.png` 为编辑底图。

### 06 · `zhiqiu_normal.png` · 常态

```text
Modern Japanese-Chinese high school youth anime visual novel art style (inspired by Makoto Shinkai & Kyoto Animation), crisp clean dark-brown anime lineart, luminous cel-shading with soft sunlit rim lighting, expressive anime eyes, vibrant summer baseball academy palette, high detail, NO text, NO watermark, NO speech bubbles.
Create one original, age-appropriate waist-up standing sprite of Su Zhiqiu, the thoughtful team analyst, a 17-year-old Chinese high school student with a straight midnight-blue chin-length bob, blue-gray eyes behind black rectangular glasses, a cream-piped navy blazer, white shirt and blue striped tie. Hug a blue spiral scorebook and pencil to the chest, gaze steady with a slight knowing smile. Slight three-quarter turn, centered at eye level, 8% clear headroom, hair and elbows inside frame, clean flat cut at waist aligned to bottom. 1024x1536 PNG with true alpha, clean edges, no backdrop, floor shadow or checkerboard.
```

### 07 · `zhiqiu_happy.png` · 开心

```text
Modern Japanese-Chinese high school youth anime visual novel art style (inspired by Makoto Shinkai & Kyoto Animation), crisp clean dark-brown anime lineart, luminous cel-shading with soft sunlit rim lighting, expressive anime eyes, vibrant summer baseball academy palette, high detail, NO text, NO watermark, NO speech bubbles.
Edit the attached normal portrait of Su Zhiqiu, the thoughtful team analyst. Change only her facial expression to a radiant open-eyed smile, lifted cheeks and a hint of upper teeth. Preserve her glasses, notebook spiral and pencil, every strand of hair, pose, shoulder line, hands, outfit, scale, lighting and framing. Keep all pixels outside her face identical to the original. Return one 1024x1536 transparent PNG with the original alpha silhouette.
```

### 08 · `zhiqiu_blush.png` · 害羞

```text
Modern Japanese-Chinese high school youth anime visual novel art style (inspired by Makoto Shinkai & Kyoto Animation), crisp clean dark-brown anime lineart, luminous cel-shading with soft sunlit rim lighting, expressive anime eyes, vibrant summer baseball academy palette, high detail, NO text, NO watermark, NO speech bubbles.
Edit the attached normal portrait of Su Zhiqiu, the thoughtful team analyst. Change only her facial expression to shy pink cheeks, eyes glancing slightly aside and a small embarrassed smile. Preserve her glasses, notebook spiral and pencil, every strand of hair, pose, shoulder line, hands, outfit, scale, lighting and framing. Keep all pixels outside her face identical to the original. Return one 1024x1536 transparent PNG with the original alpha silhouette.
```

### 09 · `zhiqiu_surprised.png` · 惊讶

```text
Modern Japanese-Chinese high school youth anime visual novel art style (inspired by Makoto Shinkai & Kyoto Animation), crisp clean dark-brown anime lineart, luminous cel-shading with soft sunlit rim lighting, expressive anime eyes, vibrant summer baseball academy palette, high detail, NO text, NO watermark, NO speech bubbles.
Edit the attached normal portrait of Su Zhiqiu, the thoughtful team analyst. Change only her facial expression to wide surprised eyes, eyebrows lifted and lips forming a small O. Preserve her glasses, notebook spiral and pencil, every strand of hair, pose, shoulder line, hands, outfit, scale, lighting and framing. Keep all pixels outside her face identical to the original. Return one 1024x1536 transparent PNG with the original alpha silhouette.
```

### 10 · `zhiqiu_tearful.png` · 感动

```text
Modern Japanese-Chinese high school youth anime visual novel art style (inspired by Makoto Shinkai & Kyoto Animation), crisp clean dark-brown anime lineart, luminous cel-shading with soft sunlit rim lighting, expressive anime eyes, vibrant summer baseball academy palette, high detail, NO text, NO watermark, NO speech bubbles.
Edit the attached normal portrait of Su Zhiqiu, the thoughtful team analyst. Change only her facial expression to glistening tears in the eyes and a trembling gentle smile, with no tears outside the face. Preserve her glasses, notebook spiral and pencil, every strand of hair, pose, shoulder line, hands, outfit, scale, lighting and framing. Keep all pixels outside her face identical to the original. Return one 1024x1536 transparent PNG with the original alpha silhouette.
```

**白书瑶**　可附旧头像 `public/assets/manga/manager-yuzhi.webp`。后四张均以 `shuyao_normal.png` 为编辑底图。

### 11 · `shuyao_normal.png` · 常态

```text
Modern Japanese-Chinese high school youth anime visual novel art style (inspired by Makoto Shinkai & Kyoto Animation), crisp clean dark-brown anime lineart, luminous cel-shading with soft sunlit rim lighting, expressive anime eyes, vibrant summer baseball academy palette, high detail, NO text, NO watermark, NO speech bubbles.
Create one original, age-appropriate waist-up standing sprite of Bai Shuyao, the elegant sponsorship advisor, a 17-year-old Chinese high school student with long wavy auburn hair, a pink bow and gold star hairpin, reddish brown eyes, a lavender cardigan over a white shirt with a burgundy bow. Hold a small gold cheering horn with pink streamers at chest level, head slightly tilted, a composed smile. Slight three-quarter turn, centered at eye level, 8% clear headroom, hair and elbows inside frame, clean flat cut at waist aligned to bottom. 1024x1536 PNG with true alpha, clean edges, no backdrop, floor shadow or checkerboard.
```

### 12 · `shuyao_happy.png` · 开心

```text
Modern Japanese-Chinese high school youth anime visual novel art style (inspired by Makoto Shinkai & Kyoto Animation), crisp clean dark-brown anime lineart, luminous cel-shading with soft sunlit rim lighting, expressive anime eyes, vibrant summer baseball academy palette, high detail, NO text, NO watermark, NO speech bubbles.
Edit the attached normal portrait of Bai Shuyao, the elegant sponsorship advisor. Change only her facial expression to a radiant open-eyed smile, lifted cheeks and a hint of upper teeth. Preserve her star hairpin, bows and gold horn, every strand of hair, pose, shoulder line, hands, outfit, scale, lighting and framing. Keep all pixels outside her face identical to the original. Return one 1024x1536 transparent PNG with the original alpha silhouette.
```

### 13 · `shuyao_blush.png` · 害羞

```text
Modern Japanese-Chinese high school youth anime visual novel art style (inspired by Makoto Shinkai & Kyoto Animation), crisp clean dark-brown anime lineart, luminous cel-shading with soft sunlit rim lighting, expressive anime eyes, vibrant summer baseball academy palette, high detail, NO text, NO watermark, NO speech bubbles.
Edit the attached normal portrait of Bai Shuyao, the elegant sponsorship advisor. Change only her facial expression to shy pink cheeks, eyes glancing slightly aside and a small embarrassed smile. Preserve her star hairpin, bows and gold horn, every strand of hair, pose, shoulder line, hands, outfit, scale, lighting and framing. Keep all pixels outside her face identical to the original. Return one 1024x1536 transparent PNG with the original alpha silhouette.
```

### 14 · `shuyao_surprised.png` · 惊讶

```text
Modern Japanese-Chinese high school youth anime visual novel art style (inspired by Makoto Shinkai & Kyoto Animation), crisp clean dark-brown anime lineart, luminous cel-shading with soft sunlit rim lighting, expressive anime eyes, vibrant summer baseball academy palette, high detail, NO text, NO watermark, NO speech bubbles.
Edit the attached normal portrait of Bai Shuyao, the elegant sponsorship advisor. Change only her facial expression to wide surprised eyes, eyebrows lifted and lips forming a small O. Preserve her star hairpin, bows and gold horn, every strand of hair, pose, shoulder line, hands, outfit, scale, lighting and framing. Keep all pixels outside her face identical to the original. Return one 1024x1536 transparent PNG with the original alpha silhouette.
```

### 15 · `shuyao_tearful.png` · 感动

```text
Modern Japanese-Chinese high school youth anime visual novel art style (inspired by Makoto Shinkai & Kyoto Animation), crisp clean dark-brown anime lineart, luminous cel-shading with soft sunlit rim lighting, expressive anime eyes, vibrant summer baseball academy palette, high detail, NO text, NO watermark, NO speech bubbles.
Edit the attached normal portrait of Bai Shuyao, the elegant sponsorship advisor. Change only her facial expression to glistening tears in the eyes and a trembling gentle smile, with no tears outside the face. Preserve her star hairpin, bows and gold horn, every strand of hair, pose, shoulder line, hands, outfit, scale, lighting and framing. Keep all pixels outside her face identical to the original. Return one 1024x1536 transparent PNG with the original alpha silhouette.
```

**温知夏**　先确定常态立绘。后四张均以 `wen_zhixia_normal.png` 为编辑底图。

### 16 · `wen_zhixia_normal.png` · 常态

```text
Modern Japanese-Chinese high school youth anime visual novel art style (inspired by Makoto Shinkai & Kyoto Animation), crisp clean dark-brown anime lineart, luminous cel-shading with soft sunlit rim lighting, expressive anime eyes, vibrant summer baseball academy palette, high detail, NO text, NO watermark, NO speech bubbles.
Create one original, age-appropriate waist-up standing sprite of Wen Zhixia, the school sports journalist and childhood friend, a 17-year-old Chinese high school student with a warm chestnut bob, a small mint-green hairclip, bright amber eyes, a light cream cardigan over a white school shirt and a vintage silver DSLR on a woven strap. Rest one hand on the lens and hold a reporter pad low in the other, with a gentle confident smile. Slight three-quarter turn, centered at eye level, 8% clear headroom, hair and elbows inside frame, clean flat cut at waist aligned to bottom. 1024x1536 PNG with true alpha, clean edges, no backdrop, floor shadow or checkerboard.
```

### 17 · `wen_zhixia_happy.png` · 开心

```text
Modern Japanese-Chinese high school youth anime visual novel art style (inspired by Makoto Shinkai & Kyoto Animation), crisp clean dark-brown anime lineart, luminous cel-shading with soft sunlit rim lighting, expressive anime eyes, vibrant summer baseball academy palette, high detail, NO text, NO watermark, NO speech bubbles.
Edit the attached normal portrait of Wen Zhixia, the school sports journalist and childhood friend. Change only her facial expression to a radiant open-eyed smile, lifted cheeks and a hint of upper teeth. Preserve her mint hairclip, reporter pad and camera strap, every strand of hair, pose, shoulder line, hands, outfit, scale, lighting and framing. Keep all pixels outside her face identical to the original. Return one 1024x1536 transparent PNG with the original alpha silhouette.
```

### 18 · `wen_zhixia_blush.png` · 害羞

```text
Modern Japanese-Chinese high school youth anime visual novel art style (inspired by Makoto Shinkai & Kyoto Animation), crisp clean dark-brown anime lineart, luminous cel-shading with soft sunlit rim lighting, expressive anime eyes, vibrant summer baseball academy palette, high detail, NO text, NO watermark, NO speech bubbles.
Edit the attached normal portrait of Wen Zhixia, the school sports journalist and childhood friend. Change only her facial expression to shy pink cheeks, eyes glancing slightly aside and a small embarrassed smile. Preserve her mint hairclip, reporter pad and camera strap, every strand of hair, pose, shoulder line, hands, outfit, scale, lighting and framing. Keep all pixels outside her face identical to the original. Return one 1024x1536 transparent PNG with the original alpha silhouette.
```

### 19 · `wen_zhixia_surprised.png` · 惊讶

```text
Modern Japanese-Chinese high school youth anime visual novel art style (inspired by Makoto Shinkai & Kyoto Animation), crisp clean dark-brown anime lineart, luminous cel-shading with soft sunlit rim lighting, expressive anime eyes, vibrant summer baseball academy palette, high detail, NO text, NO watermark, NO speech bubbles.
Edit the attached normal portrait of Wen Zhixia, the school sports journalist and childhood friend. Change only her facial expression to wide surprised eyes, eyebrows lifted and lips forming a small O. Preserve her mint hairclip, reporter pad and camera strap, every strand of hair, pose, shoulder line, hands, outfit, scale, lighting and framing. Keep all pixels outside her face identical to the original. Return one 1024x1536 transparent PNG with the original alpha silhouette.
```

### 20 · `wen_zhixia_tearful.png` · 感动

```text
Modern Japanese-Chinese high school youth anime visual novel art style (inspired by Makoto Shinkai & Kyoto Animation), crisp clean dark-brown anime lineart, luminous cel-shading with soft sunlit rim lighting, expressive anime eyes, vibrant summer baseball academy palette, high detail, NO text, NO watermark, NO speech bubbles.
Edit the attached normal portrait of Wen Zhixia, the school sports journalist and childhood friend. Change only her facial expression to glistening tears in the eyes and a trembling gentle smile, with no tears outside the face. Preserve her mint hairclip, reporter pad and camera strap, every strand of hair, pose, shoulder line, hands, outfit, scale, lighting and framing. Keep all pixels outside her face identical to the original. Return one 1024x1536 transparent PNG with the original alpha silhouette.
```

**陆昭宁**　先确定常态立绘。后四张均以 `lu_zhaoning_normal.png` 为编辑底图。

### 21 · `lu_zhaoning_normal.png` · 常态

```text
Modern Japanese-Chinese high school youth anime visual novel art style (inspired by Makoto Shinkai & Kyoto Animation), crisp clean dark-brown anime lineart, luminous cel-shading with soft sunlit rim lighting, expressive anime eyes, vibrant summer baseball academy palette, high detail, NO text, NO watermark, NO speech bubbles.
Create one original, age-appropriate waist-up standing sprite of Lu Zhaoning, the rival academy's head manager, a 17-year-old Chinese high school student with long sleek jet-black hair half tied with a crimson silk ribbon, sharp dark-violet eyes and a tailored navy-and-gold blazer with a gold school crest. Hold a closed folding fan below the chin, chin slightly lifted, lips composed and expression cool. Slight three-quarter turn, centered at eye level, 8% clear headroom, hair and elbows inside frame, clean flat cut at waist aligned to bottom. 1024x1536 PNG with true alpha, clean edges, no backdrop, floor shadow or checkerboard.
```

### 22 · `lu_zhaoning_happy.png` · 开心

```text
Modern Japanese-Chinese high school youth anime visual novel art style (inspired by Makoto Shinkai & Kyoto Animation), crisp clean dark-brown anime lineart, luminous cel-shading with soft sunlit rim lighting, expressive anime eyes, vibrant summer baseball academy palette, high detail, NO text, NO watermark, NO speech bubbles.
Edit the attached normal portrait of Lu Zhaoning, the rival academy's head manager. Change only her facial expression to a radiant open-eyed smile, lifted cheeks and a hint of upper teeth. Preserve her silk ribbon, fan and gold crest, every strand of hair, pose, shoulder line, hands, outfit, scale, lighting and framing. Keep all pixels outside her face identical to the original. Return one 1024x1536 transparent PNG with the original alpha silhouette.
```

### 23 · `lu_zhaoning_blush.png` · 害羞

```text
Modern Japanese-Chinese high school youth anime visual novel art style (inspired by Makoto Shinkai & Kyoto Animation), crisp clean dark-brown anime lineart, luminous cel-shading with soft sunlit rim lighting, expressive anime eyes, vibrant summer baseball academy palette, high detail, NO text, NO watermark, NO speech bubbles.
Edit the attached normal portrait of Lu Zhaoning, the rival academy's head manager. Change only her facial expression to shy pink cheeks, eyes glancing slightly aside and a small embarrassed smile. Preserve her silk ribbon, fan and gold crest, every strand of hair, pose, shoulder line, hands, outfit, scale, lighting and framing. Keep all pixels outside her face identical to the original. Return one 1024x1536 transparent PNG with the original alpha silhouette.
```

### 24 · `lu_zhaoning_surprised.png` · 惊讶

```text
Modern Japanese-Chinese high school youth anime visual novel art style (inspired by Makoto Shinkai & Kyoto Animation), crisp clean dark-brown anime lineart, luminous cel-shading with soft sunlit rim lighting, expressive anime eyes, vibrant summer baseball academy palette, high detail, NO text, NO watermark, NO speech bubbles.
Edit the attached normal portrait of Lu Zhaoning, the rival academy's head manager. Change only her facial expression to wide surprised eyes, eyebrows lifted and lips forming a small O. Preserve her silk ribbon, fan and gold crest, every strand of hair, pose, shoulder line, hands, outfit, scale, lighting and framing. Keep all pixels outside her face identical to the original. Return one 1024x1536 transparent PNG with the original alpha silhouette.
```

### 25 · `lu_zhaoning_tearful.png` · 感动

```text
Modern Japanese-Chinese high school youth anime visual novel art style (inspired by Makoto Shinkai & Kyoto Animation), crisp clean dark-brown anime lineart, luminous cel-shading with soft sunlit rim lighting, expressive anime eyes, vibrant summer baseball academy palette, high detail, NO text, NO watermark, NO speech bubbles.
Edit the attached normal portrait of Lu Zhaoning, the rival academy's head manager. Change only her facial expression to glistening tears in the eyes and a trembling gentle smile, with no tears outside the face. Preserve her silk ribbon, fan and gold crest, every strand of hair, pose, shoulder line, hands, outfit, scale, lighting and framing. Keep all pixels outside her face identical to the original. Return one 1024x1536 transparent PNG with the original alpha silhouette.
```

## 横图 · 26–37

### 26 · `v4_date_xiaoxia.png` · 林小夏 · 雨后江风

```text
Modern Japanese-Chinese high school youth anime visual novel art style (inspired by Makoto Shinkai & Kyoto Animation), crisp clean dark-brown anime lineart, luminous cel-shading with soft sunlit rim lighting, expressive anime eyes, vibrant summer baseball academy palette, high detail, NO text, NO watermark, NO speech bubbles.
A first-person visual novel scene featuring only Lin Xiaoxia, the energetic team manager. Match her attached portrait, including a high side ponytail of warm brown hair tied in navy, bright brown eyes, a navy-and-white varsity jacket over a tangerine T-shirt and a silver whistle, except for the prop changes below. At dusk under a covered walkway on the Huangpu riverside, the last rain rolls off a corrugated roof. She cradles a chipped yellow megaphone with both hands and turns to the viewer with a tearful smile. A narrow shaft of tangerine sunlight links her cheek and the river. Frame her through a wet railing. Opaque 1536x1024 PNG, compose for a centered 16:9 crop. Keep important details within the central 80% of image height and leave the bottom fifth quiet for dialogue. No lettering or logos.
```

### 27 · `v4_date_zhiqiu.png` · 苏知秋 · 雨夜手账

```text
Modern Japanese-Chinese high school youth anime visual novel art style (inspired by Makoto Shinkai & Kyoto Animation), crisp clean dark-brown anime lineart, luminous cel-shading with soft sunlit rim lighting, expressive anime eyes, vibrant summer baseball academy palette, high detail, NO text, NO watermark, NO speech bubbles.
A first-person visual novel scene featuring only Su Zhiqiu, the thoughtful team analyst. Match her attached portrait, including a straight midnight-blue chin-length bob, blue-gray eyes behind black rectangular glasses, a cream-piped navy blazer, white shirt and blue striped tie, except for the prop changes below. A plane-tree-lined lane seen through a rain-streaked Shanghai cafe window at night. Looking across a small table, she lifts her eyes from a damp open blue scorebook, moved to a quiet smile. An amber reading lamp catches beads of water on the curling page and steam from a teacup. Leave the lenses clear. Opaque 1536x1024 PNG, compose for a centered 16:9 crop. Keep important details within the central 80% of image height and leave the bottom fifth quiet for dialogue. No lettering or logos.
```

### 28 · `v4_date_shuyao.png` · 白书瑶 · 两张票

```text
Modern Japanese-Chinese high school youth anime visual novel art style (inspired by Makoto Shinkai & Kyoto Animation), crisp clean dark-brown anime lineart, luminous cel-shading with soft sunlit rim lighting, expressive anime eyes, vibrant summer baseball academy palette, high detail, NO text, NO watermark, NO speech bubbles.
A first-person visual novel scene featuring only Bai Shuyao, the elegant sponsorship advisor. Match her attached portrait, including long wavy auburn hair, a pink bow and gold star hairpin, reddish brown eyes, a lavender cardigan over a white shirt with a burgundy bow, except for the prop changes below. Under the sheltered stone terrace by the Bund clock tower at night, she offers two creased paper admission tickets with abstract borders to the viewer. Tears of relief catch violet light from across the river. Place the hands and both tickets near her face, in sharp focus against a soft field of distant windows. Opaque 1536x1024 PNG, compose for a centered 16:9 crop. Keep important details within the central 80% of image height and leave the bottom fifth quiet for dialogue. No lettering or logos.
```

### 29 · `v4_date_zhixia.png` · 温知夏 · 雨幕

```text
Modern Japanese-Chinese high school youth anime visual novel art style (inspired by Makoto Shinkai & Kyoto Animation), crisp clean dark-brown anime lineart, luminous cel-shading with soft sunlit rim lighting, expressive anime eyes, vibrant summer baseball academy palette, high detail, NO text, NO watermark, NO speech bubbles.
A first-person visual novel scene featuring only Wen Zhixia, the school sports journalist and childhood friend. Match her attached portrait, including a warm chestnut bob, a small mint-green hairclip, bright amber eyes, a light cream cardigan over a white school shirt and a vintage silver DSLR on a woven strap, except for the prop changes below. Evening rain at a bus shelter on an old Shanghai street lined with plane trees. Her silver camera hangs lens down, both hands resting on it. For once she looks directly at the viewer with tearful amber eyes. A passing bus casts a long mint reflection across the wet road, and the hairclip echoes it. Opaque 1536x1024 PNG, compose for a centered 16:9 crop. Keep important details within the central 80% of image height and leave the bottom fifth quiet for dialogue. No lettering or logos.
```

### 30 · `v4_date_zhaoning.png` · 陆昭宁 · 暂停练习

```text
Modern Japanese-Chinese high school youth anime visual novel art style (inspired by Makoto Shinkai & Kyoto Animation), crisp clean dark-brown anime lineart, luminous cel-shading with soft sunlit rim lighting, expressive anime eyes, vibrant summer baseball academy palette, high detail, NO text, NO watermark, NO speech bubbles.
A first-person visual novel scene featuring only Lu Zhaoning, the rival academy's head manager. Match her attached portrait, including long sleek jet-black hair half tied with a crimson silk ribbon, sharp dark-violet eyes and a tailored navy-and-gold blazer with a gold school crest, except for the prop changes below. Visitors' dugout after rain interrupts a joint practice at night. Seated alone on the bench, she holds a red-stitched white baseball close to a closed folding fan. She has just let her guard down, eyes wet, shoulders relaxed. Frame a triangle of red clay, rain in the floodlights and her crimson ribbon through the dugout opening. Opaque 1536x1024 PNG, compose for a centered 16:9 crop. Keep important details within the central 80% of image height and leave the bottom fifth quiet for dialogue. No lettering or logos.
```

### 31 · `v4_confess_zhixia.png` · 温知夏 · 毕业相册

```text
Modern Japanese-Chinese high school youth anime visual novel art style (inspired by Makoto Shinkai & Kyoto Animation), crisp clean dark-brown anime lineart, luminous cel-shading with soft sunlit rim lighting, expressive anime eyes, vibrant summer baseball academy palette, high detail, NO text, NO watermark, NO speech bubbles.
A first-person visual novel scene featuring only Wen Zhixia, the school sports journalist and childhood friend. Match her attached portrait, including a warm chestnut bob, a small mint-green hairclip, bright amber eyes, a light cream cardigan over a white school shirt and a vintage silver DSLR on a woven strap, except for the prop changes below. A quiet graduation afternoon after a sun shower. On a bench beneath plane trees outside old Shanghai garden villas, she shares a pocket album of tiny baseball photos with the viewer sitting beside her. Her blushing face turns upward, amber eyes meeting ours, the camera resting by her side. Leaf shadows ripple across the opposite page. Opaque 1536x1024 PNG, compose for a centered 16:9 crop. Keep important details within the central 80% of image height and leave the bottom fifth quiet for dialogue. No lettering or logos.
```

### 32 · `v4_confess_zhaoning.png` · 陆昭宁 · 卸下校徽

```text
Modern Japanese-Chinese high school youth anime visual novel art style (inspired by Makoto Shinkai & Kyoto Animation), crisp clean dark-brown anime lineart, luminous cel-shading with soft sunlit rim lighting, expressive anime eyes, vibrant summer baseball academy palette, high detail, NO text, NO watermark, NO speech bubbles.
A first-person visual novel scene featuring only Lu Zhaoning, the rival academy's head manager. Match her attached portrait, including long sleek jet-black hair half tied with a crimson silk ribbon, sharp dark-violet eyes and a tailored navy-and-gold blazer with a gold school crest, except for the prop changes below. A calm night on the Bund clock tower terrace after the final game. The gold school brooch has been unpinned from her blazer and now rests in her open palm, level with her shoulder. Show only one brooch. Crimson ribbon streaming in the river breeze, her usually guarded face opens into a tender smile. Soft starlight, distant stadium glow. Opaque 1536x1024 PNG, compose for a centered 16:9 crop. Keep important details within the central 80% of image height and leave the bottom fifth quiet for dialogue. No lettering or logos.
```

### 33 · `v4_epilogue_allstars.png` · 全员合照 · 盛夏

```text
Modern Japanese-Chinese high school youth anime visual novel art style (inspired by Makoto Shinkai & Kyoto Animation), crisp clean dark-brown anime lineart, luminous cel-shading with soft sunlit rim lighting, expressive anime eyes, vibrant summer baseball academy palette, high detail, NO text, NO watermark, NO speech bubbles.
Preserve the five attached characters and outfits. Summer U18 champions' photograph on the red clay diamond. Exactly five distinct girls from the attached portraits in a shallow arc at the same visual scale. From left to right, Xiaoxia with brown ponytail and silver whistle, Zhiqiu with dark bob and black glasses, Shuyao with pink bow and gold star, Zhixia with mint clip and silver camera, Zhaoning with long black hair and crimson ribbon. Two in front hold a single small gold baseball trophy together. All five look into the self-timer camera, laughing. A few gold confetti flecks, sunlit bleachers and blue sky behind them, no other figures. Opaque 1536x1024 PNG, compose for a centered 16:9 crop. Keep important details within the central 80% of image height and leave the bottom fifth quiet for dialogue. No lettering or logos.
```

### 34 · `v4_bg_wutong_cafe.png` · 梧桐老街咖啡馆

```text
Modern Japanese-Chinese high school youth anime visual novel art style (inspired by Makoto Shinkai & Kyoto Animation), crisp clean dark-brown anime lineart, luminous cel-shading with soft sunlit rim lighting, expressive anime eyes, vibrant summer baseball academy palette, high detail, NO text, NO watermark, NO speech bubbles.
An unoccupied Shanghai visual novel background, no people or silhouettes. Eye-level view, unobstructed middle for a standing sprite, stronger details at the sides. Inside an old Shanghai corner cafe in the afternoon, honey-colored wood, a small ceramic cup on a round table at far left and a tall arched window at right. Branches of plane trees cast lace shadows over the stucco wall. A quiet lane and tiled roofs outside. A muted warm center. Opaque 1536x1024 PNG, compose for a centered 16:9 crop. Keep important details within the central 80% of image height and leave the bottom fifth quiet for dialogue. No lettering or logos.
```

### 35 · `v4_bg_riverside_sunset.png` · 滨江日落步道

```text
Modern Japanese-Chinese high school youth anime visual novel art style (inspired by Makoto Shinkai & Kyoto Animation), crisp clean dark-brown anime lineart, luminous cel-shading with soft sunlit rim lighting, expressive anime eyes, vibrant summer baseball academy palette, high detail, NO text, NO watermark, NO speech bubbles.
An unoccupied Shanghai visual novel background, no people or silhouettes. Eye-level view, unobstructed middle for a standing sprite, stronger details at the sides. An empty winding path beside the Huangpu River after practice. Low iron railings lead toward a distant peach sunset on the left. A strip of sunlit water and softened Lujiazui skyline across the river, long shadows and an empty bench at far right. Clear air and gentle amber reflections. Opaque 1536x1024 PNG, compose for a centered 16:9 crop. Keep important details within the central 80% of image height and leave the bottom fifth quiet for dialogue. No lettering or logos.
```

### 36 · `v4_bg_bund_night.png` · 外滩钟楼夜景

```text
Modern Japanese-Chinese high school youth anime visual novel art style (inspired by Makoto Shinkai & Kyoto Animation), crisp clean dark-brown anime lineart, luminous cel-shading with soft sunlit rim lighting, expressive anime eyes, vibrant summer baseball academy palette, high detail, NO text, NO watermark, NO speech bubbles.
An unoccupied Shanghai visual novel background, no people or silhouettes. Eye-level view, unobstructed middle for a standing sprite, stronger details at the sides. Night view from a Bund observation terrace. A warm-lit stone clock tower with an unnumbered analog dial rises on the left, a sweep of balustrade at the bottom and a few ruby lights on riverboats to the right. Cool indigo skyline, lightly misted river in the center. Opaque 1536x1024 PNG, compose for a centered 16:9 crop. Keep important details within the central 80% of image height and leave the bottom fifth quiet for dialogue. No lettering or logos.
```

### 37 · `v4_bg_summer_festival.png` · 城隍庙夏夜灯会

```text
Modern Japanese-Chinese high school youth anime visual novel art style (inspired by Makoto Shinkai & Kyoto Animation), crisp clean dark-brown anime lineart, luminous cel-shading with soft sunlit rim lighting, expressive anime eyes, vibrant summer baseball academy palette, high detail, NO text, NO watermark, NO speech bubbles.
An unoccupied Shanghai visual novel background, no people or silhouettes. Eye-level view, unobstructed middle for a standing sprite, stronger details at the sides. A quiet side lane of Shanghai's City God Temple summer lantern fair at blue hour. Tiled eaves, unmarked vermilion paper lanterns on both sides and a small arched bridge in the middle distance, soft amber reflections on paving stones. Keep the center dusky and the upper sky open for fireworks. Opaque 1536x1024 PNG, compose for a centered 16:9 crop. Keep important details within the central 80% of image height and leave the bottom fifth quiet for dialogue. No lettering or logos.
```

## 导入与质检

在项目根目录运行。使用 Python 3.9+ 与带 WebP 支持的 Pillow 10+，按需安装依赖。

```powershell
python -m pip install "Pillow>=10"
python scripts/art/import_gpt_assets.py --verify
```

- `--verify` 会执行导入，写入前解码检查本批和已存在的 v4 WebP。允许分批导图，缺项显示为 `PENDING`。输入与已导入文件均为空时返回失败。正式合图时运行 `python scripts/art/import_gpt_assets.py --strict`，要求合计 37 张齐全。
- 若要先看效果，运行 `python scripts/art/import_gpt_assets.py --raw raw_gpt_assets --output art-preview --verify`。确认无误后再用默认目录导入。同名 WebP 会被替换，覆盖前备份已有 v4 目录和横图，回退时按原路径恢复。本批新增图也可从运行目录移回备份，恢复游戏内缺图回退。
- 立绘支持本手册的平铺命名，也支持 `xiaoxia/happy.png` 或 `heroines/xiaoxia/happy.png`。横图也可放入 `cg/`。同一目标只能提供一个源文件，重名、未知文件、非 PNG、透明度或尺寸不合格会停止导入。不要把其他预览图和输出目录放入原图目录。
- 立绘最小 512 × 768，比例 2:3。清除低透明度残边、柔化杂色、按可见边界等比缩放并贴底居中，输出 `public/assets/manga/heroines/<id>/<expression>.webp`，512 × 768，每张最多 150 KB。横图最小 1280 × 720，比例 3:2 或 16:9，输出 `public/assets/manga/cg/v4_*.webp`，1280 × 720，每张最多 180 KB。总预算上限 5.91 MB。过于密集的纹理可能超限，请精简背景噪点后重导。
- 打开 `raw_gpt_assets/contact_sheet.jpg`，前五行逐行核对同一角色的五个表情，最后三行检查构图和道具。脚本不能判断人物是否一致，也不能自动修复错位的肩膀或画在图里的棋盘格。最后在游戏图鉴切换表情，检查发丝边缘、腰线、镜框与构图，并在剧情中检查对话框遮挡。
