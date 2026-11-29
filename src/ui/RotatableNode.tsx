import {
    Handle,
    HandleProps,
    Position,
    useUpdateNodeInternals,
} from '@xyflow/react'
import { UpdateNodeInternals } from '@xyflow/system'
import React, {
    CSSProperties,
    DependencyList,
    EffectCallback,
    useEffect,
} from 'react'

export interface RotatableNodeProps {
    data: {
        id: string
        label: string
        labelMaxWidthPx?: number
        targetPosition: Position
        sourcePosition: Position
        style: CSSProperties
    }
}

const RotatableNode: React.FC<RotatableNodeProps> = ({ data }) => {
    function renderHandle(type: 'source' | 'target', position: Position) {
        return (
            <HandleComponentRotatable
                type={type}
                position={position}
                isConnectable={false}
            ></HandleComponentRotatable>
        )
    }

    const updateNodeInternals = useUpdateNodeInternalsRotatable()

    useEffectRotatable(() => {
        updateNodeInternals(data.id)
    }, [data.id, data.style.transform, updateNodeInternals])

    return (
        <div
            className="rotatable-node"
            data-testid="rotatable-node"
            aria-label={data.label}
            style={data.style}
        >
            {renderHandle('target', data.targetPosition)}
            {data.labelMaxWidthPx === undefined ? (
                data.label
            ) : (
                <span
                    className="rotatable-node__label"
                    style={{
                        flexShrink: 0,
                        width: 'max-content',
                        maxWidth: `${data.labelMaxWidthPx}px`,
                        pointerEvents: 'none',
                    }}
                >
                    {data.label}
                </span>
            )}
            {renderHandle('source', data.sourcePosition)}
        </div>
    )
}

export default RotatableNode

// For test doubles

export let HandleComponentRotatable = Handle

export function setHandleComponentRotatable(handle: React.FC<HandleProps>) {
    HandleComponentRotatable = handle as unknown as typeof Handle
}

export let useUpdateNodeInternalsRotatable = useUpdateNodeInternals

export function setUseUpdateNodeInternalsRotatable(
    fn: () => UpdateNodeInternals
) {
    useUpdateNodeInternalsRotatable = fn
}

export let useEffectRotatable = useEffect

export function setUseEffectRotatable(
    fn: (effect: EffectCallback, deps?: DependencyList) => void
) {
    useEffectRotatable = fn
}
