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
    halfGapPx: number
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
    const labelWidthPx = Math.max(
        nodeWidthPx,
        ...nodes.map(({ nameWidthPx }) => nameWidthPx)
    )
    const halfGapPx = Math.min(
        maxHalfGapPx,
        Math.max(
            minHalfGapPx,
            Math.floor(availableWidthPx / 2 - labelWidthPx - edgePaddingPx)
        )
    )
    const spans = nodes.map(({ nameHeightPx, fullNameHeightPx }) =>
        Math.max(nodePitchPx, nameHeightPx + 2, fullNameHeightPx + 2)
    )
    const spares = groupRunsOf(nodes).map((run) =>
        spareForNameOf(run, nodes, spans)
    )
    const lengthPx = sumOf(spans) + sumOf(spares)
    const midlineY = lengthPx / 2 + midlineOverhangPx

    const placeAt = (alongPx: number): Place => ({
        x: halfGapPx + nodeWidthPx / 2,
        y: lengthPx / 2 - alongPx,
        degrees: 0,
    })

    const places: Place[] = []
    let alongPx = 0

    const groups = groupRunsOf(nodes).map((run, idx): PlacedGroup => {
        const startPx = alongPx
        alongPx += spares[idx] / 2

        for (let node = run.first; node <= run.last; node++) {
            places.push(placeAt(alongPx + spans[node] / 2))
            alongPx += spans[node]
        }

        alongPx += spares[idx] / 2

        return {
            ...run,
            name: placeAt((startPx + alongPx) / 2),
            ...(idx > 0 ? { dividerBefore: placeAt(startPx) } : {}),
        }
    })

    return {
        widthPx: 2 * Math.ceil(halfGapPx + labelWidthPx + edgePaddingPx),
        heightPx: 2 * Math.ceil(midlineY + nodeHeightPx / 2 + edgePaddingPx),
        halfGapPx,
        nodes: places,
        groups,
        midlineY,
    }
}

function groupRunsOf(nodes: { group?: string }[]) {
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

function spareForNameOf(
    { group, first, last }: GroupRun,
    nodes: LayoutNode[],
    spans: number[]
) {
    const namePx =
        group === undefined
            ? 0
            : nodes[first].groupNameHeightPx + groupNameClearancePx

    return Math.max(0, namePx - sumOf(spans.slice(first, last + 1)))
}

function sumOf(values: number[]) {
    return values.reduce((sum, value) => sum + value, 0)
}

interface GroupRun {
    group?: string
    first: number
    last: number
}

export const dividerHeightPx = 9.6

const nodePitchPx = 36
const minHalfGapPx = 80
const maxHalfGapPx = 340
const edgePaddingPx = 12
const midlineOverhangPx = 32
const groupNameClearancePx = 4
