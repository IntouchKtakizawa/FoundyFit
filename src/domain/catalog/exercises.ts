import type { Exercise, MuscleGroup, Equipment, ExerciseCategory } from '../types';

const ex = (id: string, name: string, category: ExerciseCategory, muscles: MuscleGroup[], equipment: Equipment, tracking: Exercise['tracking'], tip?: string): Exercise =>
  ({ id, name, category, muscles, equipment, tracking, tip });

// Built-in exercise library. Custom exercises live in IndexedDB and are merged
// with this list at runtime.
export const EXERCISES: Exercise[] = [
  // Chest
  ex('bench-press', 'Bench Press', 'strength', ['chest', 'triceps', 'shoulders'], 'barbell', 'weight_reps', 'Use a spotter or safety arms when lifting heavier.'),
  ex('incline-db-press', 'Incline Dumbbell Press', 'strength', ['chest', 'shoulders'], 'dumbbell', 'weight_reps'),
  ex('db-fly', 'Dumbbell Fly', 'strength', ['chest'], 'dumbbell', 'weight_reps'),
  ex('push-up', 'Push-up', 'bodyweight', ['chest', 'triceps', 'core'], 'bodyweight', 'reps', 'Knees down is a perfectly good variation.'),
  ex('cable-crossover', 'Cable Crossover', 'strength', ['chest'], 'cable', 'weight_reps'),
  ex('chest-press-machine', 'Chest Press Machine', 'strength', ['chest', 'triceps'], 'machine', 'weight_reps'),
  // Back
  ex('deadlift', 'Deadlift', 'strength', ['back', 'hamstrings', 'glutes'], 'barbell', 'weight_reps', 'Keep the bar close and your back neutral.'),
  ex('pull-up', 'Pull-up', 'bodyweight', ['back', 'biceps'], 'bodyweight', 'reps', 'Assisted machines and bands count too.'),
  ex('lat-pulldown', 'Lat Pulldown', 'strength', ['back', 'biceps'], 'cable', 'weight_reps'),
  ex('barbell-row', 'Barbell Row', 'strength', ['back', 'biceps'], 'barbell', 'weight_reps'),
  ex('db-row', 'One-arm Dumbbell Row', 'strength', ['back'], 'dumbbell', 'weight_reps'),
  ex('seated-row', 'Seated Cable Row', 'strength', ['back'], 'cable', 'weight_reps'),
  ex('back-extension', 'Back Extension', 'bodyweight', ['back', 'glutes'], 'bodyweight', 'reps'),
  // Shoulders
  ex('ohp', 'Overhead Press', 'strength', ['shoulders', 'triceps'], 'barbell', 'weight_reps'),
  ex('db-shoulder-press', 'Dumbbell Shoulder Press', 'strength', ['shoulders'], 'dumbbell', 'weight_reps'),
  ex('lateral-raise', 'Lateral Raise', 'strength', ['shoulders'], 'dumbbell', 'weight_reps'),
  ex('face-pull', 'Face Pull', 'strength', ['shoulders', 'back'], 'cable', 'weight_reps'),
  // Arms
  ex('bicep-curl', 'Dumbbell Curl', 'strength', ['biceps'], 'dumbbell', 'weight_reps'),
  ex('hammer-curl', 'Hammer Curl', 'strength', ['biceps'], 'dumbbell', 'weight_reps'),
  ex('tricep-pushdown', 'Triceps Pushdown', 'strength', ['triceps'], 'cable', 'weight_reps'),
  ex('dips', 'Dips', 'bodyweight', ['triceps', 'chest'], 'bodyweight', 'reps'),
  ex('skull-crusher', 'Skull Crusher', 'strength', ['triceps'], 'barbell', 'weight_reps'),
  // Legs
  ex('back-squat', 'Back Squat', 'strength', ['quads', 'glutes', 'core'], 'barbell', 'weight_reps', 'Depth that feels comfortable beats depth at any cost.'),
  ex('goblet-squat', 'Goblet Squat', 'strength', ['quads', 'glutes'], 'dumbbell', 'weight_reps'),
  ex('bodyweight-squat', 'Bodyweight Squat', 'bodyweight', ['quads', 'glutes'], 'bodyweight', 'reps'),
  ex('lunge', 'Walking Lunge', 'bodyweight', ['quads', 'glutes'], 'bodyweight', 'reps'),
  ex('rdl', 'Romanian Deadlift', 'strength', ['hamstrings', 'glutes'], 'barbell', 'weight_reps'),
  ex('leg-press', 'Leg Press', 'strength', ['quads', 'glutes'], 'machine', 'weight_reps'),
  ex('leg-curl', 'Leg Curl', 'strength', ['hamstrings'], 'machine', 'weight_reps'),
  ex('leg-extension', 'Leg Extension', 'strength', ['quads'], 'machine', 'weight_reps'),
  ex('hip-thrust', 'Hip Thrust', 'strength', ['glutes', 'hamstrings'], 'barbell', 'weight_reps'),
  ex('calf-raise', 'Calf Raise', 'strength', ['calves'], 'machine', 'weight_reps'),
  ex('kb-swing', 'Kettlebell Swing', 'strength', ['glutes', 'hamstrings', 'full_body'], 'kettlebell', 'weight_reps'),
  ex('step-up', 'Step-up', 'bodyweight', ['quads', 'glutes'], 'bodyweight', 'reps'),
  // Core
  ex('plank', 'Plank', 'bodyweight', ['core'], 'bodyweight', 'duration'),
  ex('side-plank', 'Side Plank', 'bodyweight', ['core'], 'bodyweight', 'duration'),
  ex('crunch', 'Crunch', 'bodyweight', ['core'], 'bodyweight', 'reps'),
  ex('dead-bug', 'Dead Bug', 'bodyweight', ['core'], 'bodyweight', 'reps'),
  ex('hanging-knee-raise', 'Hanging Knee Raise', 'bodyweight', ['core'], 'bodyweight', 'reps'),
  ex('russian-twist', 'Russian Twist', 'bodyweight', ['core'], 'bodyweight', 'reps'),
  ex('band-pull-apart', 'Band Pull-apart', 'strength', ['shoulders', 'back'], 'band', 'reps'),
  // Full body / conditioning
  ex('burpee', 'Burpee', 'bodyweight', ['full_body', 'cardio'], 'bodyweight', 'reps'),
  ex('jumping-jacks', 'Jumping Jacks', 'cardio', ['full_body', 'cardio'], 'bodyweight', 'duration'),
  ex('jump-rope', 'Jump Rope', 'cardio', ['cardio', 'calves'], 'other', 'duration'),
  ex('farmers-carry', "Farmer's Carry", 'strength', ['full_body'], 'dumbbell', 'weight_reps'),
  // Cardio machines & outdoors
  ex('treadmill', 'Treadmill', 'cardio', ['cardio'], 'cardio_machine', 'distance_duration'),
  ex('rowing-machine', 'Rowing Machine', 'cardio', ['cardio', 'back'], 'cardio_machine', 'distance_duration'),
  ex('stationary-bike', 'Stationary Bike', 'cardio', ['cardio', 'quads'], 'cardio_machine', 'distance_duration'),
  ex('elliptical', 'Elliptical', 'cardio', ['cardio'], 'cardio_machine', 'distance_duration'),
  ex('stair-climber', 'Stair Climber', 'cardio', ['cardio', 'glutes'], 'cardio_machine', 'duration'),
  ex('outdoor-run', 'Outdoor Run', 'cardio', ['cardio'], 'other', 'distance_duration'),
  ex('swim-laps', 'Swimming Laps', 'cardio', ['cardio', 'full_body'], 'other', 'distance_duration'),
  // Stretching & mobility
  ex('hamstring-stretch', 'Hamstring Stretch', 'stretching', ['hamstrings'], 'bodyweight', 'duration'),
  ex('hip-flexor-stretch', 'Hip Flexor Stretch', 'stretching', ['glutes', 'quads'], 'bodyweight', 'duration'),
  ex('childs-pose', "Child's Pose", 'stretching', ['back'], 'bodyweight', 'duration'),
  ex('chest-opener', 'Doorway Chest Opener', 'stretching', ['chest', 'shoulders'], 'bodyweight', 'duration'),
  ex('cat-cow', 'Cat-Cow', 'mobility', ['back', 'core'], 'bodyweight', 'reps'),
  ex('worlds-greatest', "World's Greatest Stretch", 'mobility', ['full_body'], 'bodyweight', 'reps'),
  ex('hip-circles', 'Hip Circles', 'mobility', ['glutes'], 'bodyweight', 'reps'),
  ex('thoracic-rotation', 'Thoracic Rotation', 'mobility', ['back'], 'bodyweight', 'reps'),
  ex('foam-roll', 'Foam Rolling', 'mobility', ['full_body'], 'other', 'duration'),
  // Sport drills
  ex('shooting-practice', 'Shooting Practice', 'sport', ['full_body'], 'other', 'duration'),
  ex('agility-ladder', 'Agility Ladder', 'sport', ['calves', 'cardio'], 'other', 'duration'),
];

export const MUSCLE_LABELS: Record<MuscleGroup, string> = {
  chest: 'Chest', back: 'Back', shoulders: 'Shoulders', biceps: 'Biceps', triceps: 'Triceps', core: 'Core',
  glutes: 'Glutes', quads: 'Quads', hamstrings: 'Hamstrings', calves: 'Calves', full_body: 'Full body', cardio: 'Cardio',
};

export const EQUIPMENT_LABELS: Record<Equipment, string> = {
  barbell: 'Barbell', dumbbell: 'Dumbbell', kettlebell: 'Kettlebell', machine: 'Machine', cable: 'Cable',
  bodyweight: 'Bodyweight', band: 'Band', cardio_machine: 'Cardio machine', other: 'Other',
};

export const EXERCISE_CATEGORY_LABELS: Record<ExerciseCategory, string> = {
  strength: 'Strength', bodyweight: 'Bodyweight', cardio: 'Cardio', stretching: 'Stretching', mobility: 'Mobility', sport: 'Sport',
};

export const TRACKING_LABELS: Record<Exercise['tracking'], string> = {
  weight_reps: 'Weight × reps', reps: 'Reps only', duration: 'Time', distance_duration: 'Distance + time',
};
