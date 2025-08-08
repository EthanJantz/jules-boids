// Flocking
// Daniel Shiffman
// https://thecodingtrain.com/CodingChallenges/124-flocking-simulation.html
//
// Homestuck Quadrant Logic by Jules
// With QuadTree optimization

let flock = [];
const MAX_BOIDS = 200;

// --- SLIDER VARIABLES ---
let queernessSlider, clinginessSlider, confidenceSlider, extraversionSlider, rageSlider;

// --- INTERACTION ---
let gravityPoints = [];
let impulsePoints = [];

// --- BOID TYPES & COLORS ---
const QUADRANT_COLORS = {
  MATESPRIT: null, // Red
  MOIRAIL: null,   // Pink
  KISMESIS: null,  // Black
  AUSPISTICE: null // Gray
};
const BOID_TYPES = {};

function setup() {
  const canvasContainer = document.getElementById('canvas-container');
  const canvas = createCanvas(800, 600);
  canvas.parent(canvasContainer);
  canvas.elt.oncontextmenu = (e) => e.preventDefault();

  // --- DEFINE COLORS ---
  QUADRANT_COLORS.MATESPRIT = color(255, 0, 0, 220);   // ♥
  QUADRANT_COLORS.MOIRAIL = color(240, 99, 164, 220); // ♦
  QUADRANT_COLORS.KISMESIS = color(60, 60, 60, 220);    // ♠
  QUADRANT_COLORS.AUSPISTICE = color(150, 150, 150, 220); // ♣

  // --- MAP STRINGS TO COLORS FOR TYPE CHECKING ---
  BOID_TYPES.MATESPRIT = 'Matesprit';
  BOID_TYPES.MOIRAIL = 'Moirail';
  BOID_TYPES.KISMESIS = 'Kismesis';
  BOID_TYPES.AUSPISTICE = 'Auspistice';

  // --- SLIDER SETUP ---
  queernessSlider = select('#queerness');
  clinginessSlider = select('#clinginess');
  confidenceSlider = select('#confidence');
  extraversionSlider = select('#extraversion');
  rageSlider = select('#rage');

  // --- CREATE BOIDS ---
  const types = Object.keys(BOID_TYPES);
  for (let i = 0; i < 150; i++) {
    const randomType = random(types);
    flock.push(new Boid(BOID_TYPES[randomType]));
  }
}

function draw() {
  background(20, 25, 30);

  // --- BUILD QUADTREE ---
  let boundary = new Rectangle(width / 2, height / 2, width / 2, height / 2);
  let qtree = new QuadTree(boundary, 4);
  for (let boid of flock) {
    let point = new Point(boid.position.x, boid.position.y, boid);
    qtree.insert(point);
  }

  // --- UPDATE SLIDER LABELS ---
  select('#queerness-value').html(queernessSlider.value());
  select('#clinginess-value').html(clinginessSlider.value());
  select('#confidence-value').html(confidenceSlider.value());
  select('#extraversion-value').html(extraversionSlider.value());
  select('#rage-value').html(rageSlider.value());

  // --- RUN THE FLOCK ---
  for (let i = flock.length - 1; i >= 0; i--) {
    let boid = flock[i];
    boid.run(flock, qtree); // Pass quadtree to the run method
  }

  handleInteraction();

  // --- REPRODUCTION ---
  if (frameCount % 60 === 0) { // Check every second
    attemptReproduction();
  }
}

function attemptReproduction() {
    if (flock.length >= MAX_BOIDS) return;

    const matesprits = flock.filter(b => b.type === BOID_TYPES.MATESPRIT);
    for (let i = 0; i < matesprits.length; i++) {
        for (let j = i + 1; j < matesprits.length; j++) {
            const boidA = matesprits[i];
            const boidB = matesprits[j];
            const d = dist(boidA.position.x, boidA.position.y, boidB.position.x, boidB.position.y);
            if (d < 30) { // If they are very close
                boidA.matespritTimer++;
                boidB.matespritTimer++;
                if (boidA.matespritTimer > 180 && boidB.matespritTimer > 180) { // ~3 seconds of closeness
                    const types = Object.keys(BOID_TYPES);
                    const randomType = random(types);
                    const newBoidPos = p5.Vector.add(boidA.position, boidB.position).div(2);
                    const newBoid = new Boid(BOID_TYPES[randomType]);
                    newBoid.position = newBoidPos;
                    flock.push(newBoid);
                    boidA.matespritTimer = 0; // Reset timer
                    boidB.matespritTimer = 0;
                    if (flock.length >= MAX_BOIDS) return;
                }
            } else {
                boidA.matespritTimer = 0;
                boidB.matespritTimer = 0;
            }
        }
    }
}


function mousePressed() {
    if (mouseX > 0 && mouseX < width && mouseY > 0 && mouseY < height) {
        if (mouseButton === LEFT) {
            impulsePoints.push({ pos: createVector(mouseX, mouseY), time: millis() });
        } else if (mouseButton === RIGHT) {
            gravityPoints.push(createVector(mouseX, mouseY));
        }
    }
}

function handleInteraction() {
    for (const p of gravityPoints) {
        fill(255, 255, 0, 150);
        noStroke();
        ellipse(p.x, p.y, 16, 16);
        for (let boid of flock) {
            let force = p5.Vector.sub(p, boid.position);
            let distSq = force.magSq();
            if (distSq > 1) {
                let strength = 150 / distSq;
                force.setMag(strength);
                boid.applyForce(force);
            }
        }
    }
    let now = millis();
    for (let i = impulsePoints.length - 1; i >= 0; i--) {
        const p = impulsePoints[i];
        let age = now - p.time;
        if (age > 500) {
            impulsePoints.splice(i, 1);
            continue;
        }
        let alpha = map(age, 0, 500, 200, 0);
        fill(255, 100, 0, alpha);
        noStroke();
        ellipse(p.pos.x, p.pos.y, 32, 32);
        for (let boid of flock) {
            let force = p5.Vector.sub(boid.position, p.pos);
            let distSq = force.magSq();
            if (distSq < 150 * 150) {
                let strength = map(distSq, 0, 150*150, 4, 0);
                force.setMag(strength);
                boid.applyForce(force);
            }
        }
    }
}

class Boid {
  constructor(type) {
    this.position = createVector(random(width), random(height));
    this.velocity = p5.Vector.random2D();
    this.velocity.setMag(random(2, 4));
    this.acceleration = createVector();
    this.maxForce = 0.6;
    this.maxSpeed = 4;

    this.type = type;
    this.matespritTimer = 0; // For reproduction
    this.color = this.getTypeColor();
  }

  getTypeColor() {
      if (this.type === BOID_TYPES.MATESPRIT) return QUADRANT_COLORS.MATESPRIT;
      if (this.type === BOID_TYPES.MOIRAIL) return QUADRANT_COLORS.MOIRAIL;
      if (this.type === BOID_TYPES.KISMESIS) return QUADRANT_COLORS.KISMESIS;
      if (this.type === BOID_TYPES.AUSPISTICE) return QUADRANT_COLORS.AUSPISTICE;
  }

  edges() {
    if (this.position.x > width) this.position.x = 0;
    else if (this.position.x < 0) this.position.x = width;
    if (this.position.y > height) this.position.y = 0;
    else if (this.position.y < 0) this.position.y = height;
  }

  applyForce(force) {
    this.acceleration.add(force);
  }

  run(boids, qtree) {
    this.edges();
    this.flock(boids, qtree); // Pass qtree to flock
    this.update();
    this.show();
  }

  update() {
    this.position.add(this.velocity);
    this.velocity.add(this.acceleration);
    this.velocity.limit(this.maxSpeed);
    this.acceleration.mult(0);
  }

  show() {
    const size = map(confidenceSlider.value(), 0, 1, 6, 14);
    strokeWeight(size);
    stroke(this.color);
    point(this.position.x, this.position.y);
  }

  flock(boids, qtree) { // Accept qtree as argument
    const queerness = queernessSlider.value();
    const clinginess = clinginessSlider.value();
    const confidence = confidenceSlider.value();
    const extraversion = extraversionSlider.value();
    const rage = rageSlider.value();
    const perceptionRadius = map(extraversion, 0, 1, 20, 200);

    let separation = createVector();
    let alignment = createVector();
    let cohesion = createVector();
    let quadrantForces = createVector();

    // --- Use QuadTree to get neighbors ---
    let range = new Circle(this.position.x, this.position.y, perceptionRadius);
    let neighbors = qtree.query(range);

    for (let other of neighbors) {
      const d = dist(this.position.x, this.position.y, other.position.x, other.position.y);
      if (other === this || d === 0) continue;

      // Standard Flocking
      separation.add(p5.Vector.sub(this.position, other.position).div(d * d));
      alignment.add(other.velocity);
      cohesion.add(other.position);

      // --- QUADRANT RULES ---
      const queerFactor = 1 + queerness * 2;

      // MATESPRIT (♥)
      if (this.type === BOID_TYPES.MATESPRIT && other.type === BOID_TYPES.MATESPRIT) {
        const force = p5.Vector.sub(other.position, this.position);
        const strength = 0.3 * clinginess * queerFactor;
        force.setMag(strength);
        quadrantForces.add(force);
        stroke(255, 0, 0, 20);
        line(this.position.x, this.position.y, other.position.x, other.position.y);
      }

      // KISMESIS (♠)
      if (this.type === BOID_TYPES.KISMESIS && other.type === BOID_TYPES.KISMESIS) {
        const force = p5.Vector.sub(this.position, other.position);
        const rageStrength = 0.8 * rage * queerFactor;
        force.setMag(rageStrength / (d + 1));
        quadrantForces.add(force); // Repulsion
        const orbitalForce = force.copy().rotate(HALF_PI).setMag(rageStrength * 0.2 / (d + 1));
        quadrantForces.add(orbitalForce);
        stroke(0, 0, 0, 80 * rage);
        line(this.position.x, this.position.y, other.position.x, other.position.y);
      }

      // MOIRAIL (♦)
      if (this.type === BOID_TYPES.MOIRAIL && other.type === BOID_TYPES.MOIRAIL) {
        const force = p5.Vector.sub(other.position, this.position);
        const strength = 0.2 * clinginess * queerFactor;
        force.setMag(strength);
        quadrantForces.add(force); // Gentle cohesion
        this.velocity.mult(0.995);
        stroke(240, 99, 164, 20);
        line(this.position.x, this.position.y, other.position.x, other.position.y);
      }

      // AUSPISTICE (♣) - Optimized with QuadTree
      if (this.type === BOID_TYPES.AUSPISTICE) {
        // Find kismesis boids only within the local neighborhood
        const localKismesis = neighbors.filter(b => b.type === BOID_TYPES.KISMESIS);

        if (localKismesis.length > 1) {
            for (let i = 0; i < localKismesis.length; i++) {
                for (let j = i + 1; j < localKismesis.length; j++) {
                    const boidA = localKismesis[i];
                    const boidB = localKismesis[j];

                    const distAB = dist(boidA.position.x, boidA.position.y, boidB.position.x, boidB.position.y);
                    // Check if they are in a kismesis relationship
                    if (distAB < perceptionRadius * 0.8 && distAB > 10) {
                        const midpoint = p5.Vector.add(boidA.position, boidB.position).div(2);

                        // Move towards the midpoint to mediate
                        const force = p5.Vector.sub(midpoint, this.position);
                        force.setMag(0.4 * queerFactor);
                        quadrantForces.add(force);

                        // Apply separation to the kismesis pair to mediate
                        const sepA = p5.Vector.sub(boidA.position, this.position).setMag(0.2);
                        const sepB = p5.Vector.sub(boidB.position, this.position).setMag(0.2);
                        boidA.applyForce(sepA);
                        boidB.applyForce(sepB);

                        // Visualize the mediation
                        stroke(128, 128, 128, 15);
                        line(this.position.x, this.position.y, boidA.position.x, boidA.position.y);
                        line(this.position.x, this.position.y, boidB.position.x, boidB.position.y);
                    }
                }
            }
        }
      }
    }

    if (neighbors.length > 0) {
      separation.div(neighbors.length).setMag(this.maxSpeed).sub(this.velocity).limit(this.maxForce);
      alignment.div(neighbors.length).setMag(this.maxSpeed).sub(this.velocity).limit(this.maxForce);
      cohesion.div(neighbors.length).sub(this.position).setMag(this.maxSpeed).sub(this.velocity).limit(this.maxForce);
    }

    this.applyForce(separation.mult(1 + confidence * 2));
    this.applyForce(cohesion.mult(clinginess));
    this.applyForce(alignment.mult(0.8));
    this.applyForce(quadrantForces);
  }
}
