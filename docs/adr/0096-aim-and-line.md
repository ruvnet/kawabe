# 0096. Aim, and a line

**Aiming** (`js/aim.js`). A tap with a bow looses at whoever he faces, as before. Kept down 0.2 s, the eye comes in over his shoulder (3.1 m, 0.62 m to the side) and the middle of the view is where the arrow will go; on a phone the thumb that holds the button is the one that aims. 0.85 s to full draw: 22 to 48 m/s, and up to three and a half more harm. The arrow is solved to reach what is under the mark at its speed, then flies by itself under 9.5 m/s^2 in steps of 30 cm: it finds heads (1.7 times), trunks, roofs, ground, and stays in them for 40 s. From a leap the world slows for a moment. He walks while he aims, at a third of his pace: the arms and back play the draw, the legs their own gait (`half` in js/puppet.js), so the same will do for a rider.

Four kinds: plain without end; fire (js/blaze.js does the rest); whistle, which makes everyone within 15 m look where it lands; rope, which carries the line below 48 m.

**The line** (`js/hook.js`). Every 0.22 s, five bearings ahead of the view are walked for something above him to catch on: a lip with level ground behind it, a roof in Kagari, a bough, a beam (`Q.hooks`), or else a bare face, where he ends gripping the rock. The best by angle and height gets a mark and a button. Tapped: drawn up at up to 19 m/s, and set down on top. Held: a weight on a line that shortens as it lifts him, pushed by the stick, let go with what speed it has. Thrown at someone light, they come to him reeling; at someone heavy, he goes to them with a blow.

Everybody has the hook from the start. Boulders round the home valley that stood out of steep slopes into the air are sunk into them.
