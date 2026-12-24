import { onAlpineInit } from '../../runtime/alpine';
import { createNeuraFlow } from './editor';

export type { FlowPoint, FlowViewport, FlowNodeData, FlowNode, FlowEdge, FlowConfig, NeuraFlowInstance } from './editor';

if (typeof window !== 'undefined') {
    const win = window as any;
    const NK_FLOW_BOOT = (win.__NK_FLOW_BOOT__ ??= { booted: false });

    if (!NK_FLOW_BOOT.booted) {
        NK_FLOW_BOOT.booted = true;

        const register = () => {
            const Alpine = win.Alpine;
            if (!Alpine) {
                console.warn('[neurakit/flow] Alpine not found on window.');
                return;
            }
            Alpine.data('neuraFlow', createNeuraFlow);
            Alpine.data('flowEditor', createNeuraFlow);
        };

        onAlpineInit(register);
        if (win.Alpine?.version) register();
    }

    win.neuraFlow = createNeuraFlow;
}

export { createNeuraFlow as neuraFlow };
