import type { TSeededRandom } from '@/shared/lib/random';
import type { TSurprise } from './kids-game';

export const JOURNEYS = ['chick', 'bunny', 'kitten'] as const;
export type TJourney = (typeof JOURNEYS)[number];
export type TWonder = 'starTrain' | 'balloonParade';
export const HATCH_MS = 850;
export const BOARD_MS = 2620;
export const RETURN_MS = 5430;
export const GIFT_MS = 6820;
export const STORY_MS = 8300;
export const WONDER_MS = 9200;
export const REPLY_MS = 1390;

export type TKidCue =
    | 'rocketLaunch'
    | 'tankLaunch'
    | 'starBurst'
    | 'sandPuff'
    | 'beeBuzz'
    | 'jellyDance'
    | 'chickPeep'
    | 'flowerOpens'
    | 'fishBubbles'
    | 'starTwinkle'
    | 'balloonLift'
    | 'bubbleKiss'
    | 'littleHearts'
    | 'starOrbit'
    | 'whaleFountain'
    | 'comet'
    | 'planetSmile'
    | 'crystalChime'
    | 'rocketWiggle'
    | 'ballToss'
    | 'ballCatch'
    | 'flowerBloom'
    | 'rainbow'
    | 'fireflyCatch'
    | 'eggCrack'
    | 'chickHatch'
    | 'chickBoards'
    | 'starDelivery'
    | 'potSprout'
    | 'bunnyEars'
    | 'basketLift'
    | 'carrotDelivery'
    | 'shellOpen'
    | 'kittenPeek'
    | 'boatSail'
    | 'fishDelivery'
    | TWonder
    | 'sleep';

export type TPlayCue = (name: TKidCue, side?: 0 | 1) => void;

const SOUNDS = {
    chick: ['eggCrack', 'chickHatch', 'chickBoards', 'starDelivery'],
    bunny: ['potSprout', 'bunnyEars', 'basketLift', 'carrotDelivery'],
    kitten: ['shellOpen', 'kittenPeek', 'boatSail', 'fishDelivery'],
} as const;
const REPLIES = ['bubbleKiss', 'littleHearts', 'starOrbit'] as const;

export const TOY_SOUNDS = {
    bee: 'beeBuzz',
    jelly: 'jellyDance',
    chick: 'chickPeep',
    flower: 'flowerOpens',
    fish: 'fishBubbles',
    stars: 'starTwinkle',
    balloon: 'balloonLift',
} as const;

// Кого может позвать игрушка. Повторный тычок по выросшему цветку
// зовёт к нему пчёлку, цыплёнка или шарик. У пойманной пчёлки своя ветка.
const FRIENDS: Record<TSurprise, readonly TSurprise[]> = {
    flower: ['bee', 'chick', 'balloon'],
    bee: ['flower', 'stars', 'balloon'],
    fish: ['jelly', 'stars', 'balloon'],
    jelly: ['fish', 'stars', 'flower'],
    chick: ['flower', 'balloon', 'bee'],
    stars: ['jelly', 'balloon', 'chick'],
    balloon: ['chick', 'fish', 'stars'],
};

// Случайная следующая игрушка без мгновенных повторов. В отличие от
// перетасовки колоды у соседних партий нет общей границы цикла.
export function another(random: TSeededRandom, count: number, last: number) {
    if (last < 0) return Math.floor(random() * count);
    const n = Math.floor(random() * (count - 1));
    return n >= last ? n + 1 : n;
}

/** Координаты предмета на последнем кадре. Сам палец тут не хранится. */
export class Toy {
    x = 0;
    y = 0;
    radius = 0;
    touched = -Infinity;
    reply = -1;

    private first = -1;
    private count = 0;
    constructor(
        public friend?: TSurprise,
        readonly voice?: TKidCue,
    ) {}

    answer(random: TSeededRandom, now: number) {
        this.touched = now;
        // Три разных жеста в случайном порядке. Следующая тройка
        // тоже перемешана и не начинается с только что показанного.
        if (this.count === 2) this.reply = 3 - this.first - this.reply;
        else this.reply = another(random, 3, this.reply);
        if (!this.count) this.first = this.reply;
        this.count = (this.count + 1) % 3;
    }

    surprise() {
        return this.friend && FRIENDS[this.friend][this.reply];
    }

    clear() {
        this.x = this.y = this.radius = 0;
        this.touched = -Infinity;
        this.reply = this.first = -1;
        this.count = 0;
    }
}

export class Playroom {
    readonly visible: Toy[] = [];
    readonly pilots = [new Toy('balloon'), new Toy('balloon')];
    readonly toy = new Toy();
    readonly reward = new Toy();
    readonly parade = [new Toy(), new Toy(), new Toy()];
    readonly butterfly = new Toy('bee');
    readonly ball = new Toy('balloon');
    readonly bud = new Toy('flower');
    readonly animals = [new Toy(), new Toy()];
    readonly lights = [new Toy(), new Toy()];
    readonly flowers = Array.from({ length: 10 }, () => new Toy('flower'));
    readonly wonder?: TWonder;
    readonly variant: number;
    readonly sky: number;
    journey: TJourney;
    storyAt = Infinity;
    wonderAt = Infinity;
    private stage = 0;
    private nextAt = Infinity;

    constructor(
        private readonly random: TSeededRandom,
        readonly cue: TPlayCue,
    ) {
        this.journey = JOURNEYS[another(random, JOURNEYS.length, -1)];
        const lucky = random();
        this.wonder = lucky < 0.125 ? 'starTrain' : lucky < 0.25 ? 'balloonParade' : undefined;
        this.variant = Math.floor(random() * 5);
        this.sky = random();
    }

    beginFrame() {
        this.visible.length = 0;
    }

    place(toy: Toy, x: number, y: number, radius: number) {
        toy.x = x;
        toy.y = y;
        toy.radius = radius;
        this.visible.push(toy);
    }

    private find(x: number, y: number) {
        // Верхняя игрушка выигрывает у той, которую она закрывает.
        for (let i = this.visible.length - 1; i >= 0; i--) {
            const item = this.visible[i];
            if (
                !item.radius ||
                Math.hypot(x - item.x, y - item.y) > Math.max(34, 1.26 * item.radius)
            )
                continue;
            return item;
        }
    }

    touch(x: number, y: number, now: number, side?: 0 | 1) {
        const item = this.find(x, y);
        if (item) {
            item.answer(this.random, now);
            this.cue(item.voice ?? REPLIES[item.reply], side);
        }
        if (
            this.nextAt === Infinity &&
            now - this.storyAt >= STORY_MS &&
            (item === this.reward || item === this.toy)
        ) {
            // Дать подарку ответить, прежде чем отдавать место новой истории.
            this.nextAt = now + REPLY_MS;
        }
        if (this.nextAt === Infinity) this.invite(now);
        return item;
    }

    private invite(now: number) {
        // Первый гость откликается даже на неточное касание. Подарок
        // ждёт сколько угодно, пока не позовут следующего гостя.
        if (this.storyAt !== Infinity && now - this.storyAt < STORY_MS) return;
        if (this.storyAt !== Infinity) {
            if (this.wonder && this.wonderAt === Infinity) {
                this.wonderAt = now;
                this.cue(this.wonder);
                return;
            }
            if (this.wonderAt !== Infinity && now - this.wonderAt < WONDER_MS) return;
            this.journey =
                JOURNEYS[another(this.random, JOURNEYS.length, JOURNEYS.indexOf(this.journey))];
        }
        this.stage = 0;
        this.storyAt = now;
        this.cue(SOUNDS[this.journey][0]);
    }

    update(now: number) {
        if (now >= this.nextAt) {
            this.nextAt = Infinity;
            this.invite(now);
        }
        const age = now - this.storyAt;
        const stage = age >= GIFT_MS ? 3 : age >= BOARD_MS ? 2 : age >= HATCH_MS ? 1 : 0;
        if (stage > this.stage) {
            this.stage = stage;
            // После свёрнутой вкладки не проигрываем накопленные звуки.
            const start = stage === 3 ? GIFT_MS : stage === 2 ? BOARD_MS : HATCH_MS;
            if (age - start < 350) this.cue(SOUNDS[this.journey][stage]);
        }
    }
}
