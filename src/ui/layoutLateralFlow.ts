export const nodeWidthPx = 128
export const nodeHeightPx = 35.2

export interface LateralFlowLayoutOptions {
    nodes: LayoutNode[]
    availableWidthPx: number
}

export interface LayoutNode {
    group?: string
    nameHeightPx: number
    fullNameHeightPx: number
    nameWidthPx: number
    groupNameHeightPx: number
}

export interface LateralFlowLayout {
    widthPx: number
    heightPx: number
    ringPx: { halfWidth: number; halfHeight: number }
    nodes: Place[]
    groups: PlacedGroup[]
    midlineY: number
}

export interface Place {
    x: number
    y: number
    degrees: number
}

export interface PlacedGroup {
    group?: string
    first: number
    last: number
    name: Place
    dividerBefore?: Place
}

export default function layoutLateralFlow({
    nodes,
    availableWidthPx,
}: LateralFlowLayoutOptions): LateralFlowLayout {
    const runs = groupRunsOf(nodes)
    let maxHalfWidth = Math.max(
        minHalfWidthPx,
        availableWidthPx / 2 - nodeWidthPx - edgePaddingPx
    )

    for (;;) {
        const layout = layoutWithin(maxHalfWidth, nodes, runs)
        const excess = (layout.widthPx - availableWidthPx) / 2

        if (excess <= 0 || maxHalfWidth === minHalfWidthPx) {
            return layout
        }

        maxHalfWidth = Math.max(minHalfWidthPx, maxHalfWidth - excess - 1)
    }
}

export function groupRunsOf(nodes: { group?: string }[]) {
    return nodes.reduce<GroupRun[]>((runs, { group }, idx) => {
        const current = runs.at(-1)

        if (current && current.group === group) {
            current.last = idx
        } else {
            runs.push({ group, first: idx, last: idx })
        }

        return runs
    }, [])
}

function layoutWithin(
    maxHalfWidth: number,
    nodes: LayoutNode[],
    runs: GroupRun[]
): LateralFlowLayout {
    const spares = runs.map(() => 0)

    for (let attempt = 0; ; attempt++) {
        const placed = placeOnRing(maxHalfWidth, nodes, runs, spares)
        const shortfalls = placed.groups.map((group, idx) =>
            shortfallOf(group, nodes, placed.groups[idx + 1])
        )

        if (attempt === maxAttempts || shortfalls.every((px) => px <= 0)) {
            return withBounds(placed, nodes)
        }

        shortfalls.forEach((px, idx) => {
            if (px > 0) {
                spares[idx] += 2 * px + 1
            }
        })
    }
}

function placeOnRing(
    maxHalfWidth: number,
    nodes: LayoutNode[],
    runs: GroupRun[],
    spares: number[]
) {
    const spans = nodes.map(({ nameHeightPx, fullNameHeightPx }) =>
        Math.max(nodePitchPx, nameHeightPx + 2, fullNameHeightPx + 2)
    )
    const lengthPx =
        spans.reduce((sum, px) => sum + px, nodePitchPx) +
        spares.reduce((sum, px) => sum + px, 0)
    const ring = ringOfLength(lengthPx, maxHalfWidth)
    const places: Place[] = []
    let alongPx = nodePitchPx / 2

    const groups = runs.map(({ group, first, last }, idx): PlacedGroup => {
        const startPx = alongPx
        alongPx += spares[idx] / 2

        for (let node = first; node <= last; node++) {
            places.push(ring.placeAt(alongPx + spans[node] / 2))
            alongPx += spans[node]
        }

        alongPx += spares[idx] / 2

        return {
            group,
            first,
            last,
            name: ring.placeAt((startPx + alongPx) / 2),
            ...(idx > 0 ? { dividerBefore: ring.placeAt(startPx) } : {}),
        }
    })

    return { ring, nodes: places, groups }
}

function ringOfLength(lengthPx: number, maxHalfWidth: number) {
    const radius = Math.max(minRadiusPx, lengthPx / (Math.PI - 2 * gapRadians))

    if (radius <= maxHalfWidth) {
        return new Ring(radius, radius)
    }

    let [low, high] = [maxHalfWidth, Math.max(lengthPx, maxHalfWidth)]

    while (high - low > 0.1) {
        const middle = (low + high) / 2

        if (new Ring(maxHalfWidth, middle).lengthPx < lengthPx) {
            low = middle
        } else {
            high = middle
        }
    }

    return new Ring(maxHalfWidth, high)
}

class Ring {
    private readonly lengthsPx: number[] = [0]

    public constructor(
        public readonly halfWidth: number,
        public readonly halfHeight: number
    ) {
        for (let sample = 1; sample <= ringSamples; sample++) {
            const from = this.pointAt(this.angleOf(sample - 1))
            const to = this.pointAt(this.angleOf(sample))

            this.lengthsPx.push(
                this.lengthsPx[sample - 1] +
                    Math.hypot(to.x - from.x, to.y - from.y)
            )
        }
    }

    public get lengthPx() {
        return this.lengthsPx[ringSamples]
    }

    public placeAt(alongPx: number): Place {
        const spreadPx = Math.max(0, alongPx)
        const found = this.lengthsPx.findIndex((px) => px >= spreadPx)
        const sample = found === -1 ? ringSamples : Math.max(1, found)
        const before = this.lengthsPx[sample - 1]
        const share = (spreadPx - before) / (this.lengthsPx[sample] - before)
        const angle = this.angleOf(sample - 1 + Math.min(1, share))
        const { x, y } = this.pointAt(angle)
        const radians = Math.atan2(
            Math.cos(angle) / this.halfHeight,
            Math.sin(angle) / this.halfWidth
        )

        return {
            x: x + (nodeWidthPx / 2) * Math.cos(radians),
            y: y + (nodeWidthPx / 2) * Math.sin(radians),
            degrees: (radians * 180) / Math.PI,
        }
    }

    private angleOf(sample: number) {
        return gapRadians + ((Math.PI - 2 * gapRadians) * sample) / ringSamples
    }

    private pointAt(angle: number) {
        return {
            x: this.halfWidth * Math.sin(angle),
            y: this.halfHeight * Math.cos(angle),
        }
    }
}

function shortfallOf(
    { group, first, name, dividerBefore }: PlacedGroup,
    nodes: LayoutNode[],
    next?: PlacedGroup
) {
    if (group === undefined) {
        return 0
    }

    const neededPx = nodes[first].groupNameHeightPx / 2 + 1
    const dividers = [dividerBefore, next?.dividerBefore].filter(
        (place) => place !== undefined
    )
    return Math.max(
        0,
        ...dividers.map((divider) => neededPx - distanceFrom(name, divider))
    )
}

function distanceFrom(name: Place, divider: Place) {
    const radians = (name.degrees * Math.PI) / 180

    return Math.min(
        ...[textInsetPx, nodeWidthPx].map((outPx) => {
            const { x, y } = alongFromRing(divider, outPx)

            return Math.abs(
                (y - name.y) * Math.cos(radians) -
                    (x - name.x) * Math.sin(radians)
            )
        })
    )
}

function alongFromRing({ x, y, degrees }: Place, outPx: number) {
    const radians = (degrees * Math.PI) / 180
    const fromCenterPx = outPx - nodeWidthPx / 2

    return {
        x: x + fromCenterPx * Math.cos(radians),
        y: y + fromCenterPx * Math.sin(radians),
    }
}

function withBounds(
    { ring, nodes: places, groups }: ReturnType<typeof placeOnRing>,
    nodes: LayoutNode[]
): LateralFlowLayout {
    const midlineY = ring.halfHeight + midlineOverhangPx
    const corners = [
        ...places.flatMap((place, idx) =>
            cornersOf(
                place,
                Math.max(
                    nodeHeightPx,
                    nodes[idx].nameHeightPx,
                    nodes[idx].fullNameHeightPx
                ),
                Math.max(nodeWidthPx, nodes[idx].nameWidthPx)
            )
        ),
        ...groups.flatMap(({ first, name, dividerBefore }) => [
            ...cornersOf(name, nodes[first].groupNameHeightPx),
            ...(dividerBefore ? cornersOf(dividerBefore, dividerHeightPx) : []),
        ]),
        { x: ring.halfWidth, y: midlineY + nodeHeightPx / 2 },
    ]
    const extentOf = (values: number[]) =>
        2 * Math.ceil(Math.max(...values.map(Math.abs)) + edgePaddingPx)

    return {
        widthPx: extentOf(corners.map(({ x }) => x)),
        heightPx: extentOf(corners.map(({ y }) => y)),
        ringPx: { halfWidth: ring.halfWidth, halfHeight: ring.halfHeight },
        nodes: places,
        groups,
        midlineY,
    }
}

function cornersOf(
    { x, y, degrees }: Place,
    heightPx: number,
    widthPx = nodeWidthPx
) {
    const radians = (degrees * Math.PI) / 180
    const [cos, sin] = [Math.cos(radians), Math.sin(radians)]
    const halfWidth = nodeWidthPx / 2
    const halfHeight = heightPx / 2

    return [
        [-halfWidth, -halfHeight],
        [widthPx - halfWidth, -halfHeight],
        [widthPx - halfWidth, halfHeight],
        [-halfWidth, halfHeight],
    ].map(([along, across]) => ({
        x: x + along * cos - across * sin,
        y: y + along * sin + across * cos,
    }))
}

export interface GroupRun {
    group?: string
    first: number
    last: number
}

export const dividerHeightPx = 9.6

const nodePitchPx = 36
const gapRadians = Math.PI / 9
const minRadiusPx = 60
const minHalfWidthPx = 80
const edgePaddingPx = 12
const midlineOverhangPx = 32
const textInsetPx = 8
const ringSamples = 360
const maxAttempts = 100
