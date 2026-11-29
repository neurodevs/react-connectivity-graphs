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
    const sidePaddingPx =
        availableWidthPx < narrowWidthPx ? narrowPaddingPx : edgePaddingPx
    const halfGapPx = Math.min(
        maxHalfGapPx,
        Math.max(
            minHalfGapPx,
            Math.floor(availableWidthPx / 2 - labelWidthPx - sidePaddingPx)
        )
    )
    const runs = groupRunsOf(nodes)
    const pitchPx = Math.max(
        nodeHeightPx + nodeSpacePx,
        ...nodes.flatMap(({ nameHeightPx, fullNameHeightPx }) => [
            nameHeightPx + nameClearancePx,
            fullNameHeightPx + nameClearancePx,
        ]),
        ...runs.map((run) => pitchForGroupNameOf(run, nodes))
    )
    const lengthPx = nodes.length * pitchPx
    const midlineY = lengthPx / 2 + midlineOverhangPx

    const placeAt = (alongPx: number): Place => ({
        x: halfGapPx + nodeWidthPx / 2,
        y: lengthPx / 2 - alongPx,
        degrees: 0,
    })

    const places = nodes.map((_, idx) => placeAt((idx + 0.5) * pitchPx))

    const groups = runs.map((run, idx): PlacedGroup => {
        const startPx = run.first * pitchPx
        const endPx = (run.last + 1) * pitchPx

        return {
            ...run,
            name: placeAt((startPx + endPx) / 2),
            ...(idx > 0 ? { dividerBefore: placeAt(startPx) } : {}),
        }
    })

    return {
        widthPx: 2 * Math.ceil(halfGapPx + labelWidthPx + sidePaddingPx),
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

function pitchForGroupNameOf(
    { group, first, last }: GroupRun,
    nodes: LayoutNode[]
) {
    const namePx =
        group === undefined
            ? 0
            : nodes[first].groupNameHeightPx + groupNameClearancePx

    return namePx / (last - first + 1)
}

interface GroupRun {
    group?: string
    first: number
    last: number
}

export const dividerHeightPx = 9.6

const nodeSpacePx = 4.8
const nameClearancePx = 2
const minHalfGapPx = 24
const maxHalfGapPx = 340
const edgePaddingPx = 12
const narrowWidthPx = 440
const narrowPaddingPx = 4
const midlineOverhangPx = 32
const groupNameClearancePx = 4
