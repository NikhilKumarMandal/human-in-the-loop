import {
    Annotation,
    Command,
    END,
    interrupt,
    MemorySaver,
    MessagesAnnotation,
    START,
    StateGraph
} from "@langchain/langgraph";
import readline from "node:readline/promises";


const State = Annotation.Root({
    ...MessagesAnnotation.spec,
    firstDraft: Annotation<string>,
    approved: Annotation<boolean>
});


async function draft(state:typeof State.State) {
    console.log("Draft is ready");

    return {
        firstDraft: "This is our firsr draft"
    };
};


async function approval(state:typeof State.State) {
    const approved = interrupt("Do you approved this action");
    if (approved === "true") {
        return {approved: true}
    } else {
        return {approved: false}
    }
}


async function send(state: typeof State.State) {
    
    

    if (state.approved) {
        console.log("Sending email", state.firstDraft);
        return {
            messages: [
                {
                    role: "assistant", content: "Done!"
                }
            ]
        };
    } else {
        return {
            messages: [
                {
                    role: "assistant", content: "You didn't approved the action"
                }
            ]
        }
    }
    
};

const graph = new StateGraph(State)
    .addNode("draft", draft)
    .addNode("approval",approval)
    .addNode("send", send)
    .addEdge(START, "draft")
    .addEdge("draft", "approval")
    .addEdge("approval", "send")
    .addEdge("send", END)



const app = graph.compile({ checkpointer: new MemorySaver() });

const rl = readline.createInterface({
    input: process.stdin,
    output: process.stdout
});

async function main() {

    const config = { configurable: { thread_id: "1" } };

    let interrupts:any[] = []

    
    while (true) {
        
        const query = await rl.question("You: ");

        if (query === "/bye") break;
        // const ourState =await app.getState(config);

        // console.log("ourState", ourState);
        

        let input = {
            messages: [
                {
                    role: "human",
                    content: query,
                }
            ]
        };

    if (interrupts.length) {
        input = new Command({resume: query === "yes" ? "true" : "false"})
    };
        
        const result = await app.invoke(
            input,
            config
        );
        interrupts = [];

        type stateWithInterrupt = typeof State.State & {
            __interrupt__: {
                id: string,
                value: string
            }[]
        }
        const _result = (result as stateWithInterrupt).__interrupt__;

        if (_result) {
            interrupts.push(_result[0])
            // take user input then reinvoke graph
            console.log("AI: ",_result[0]?.value)
        } else {
            console.log(`AI: `, result.messages[result.messages.length - 1]?.content);
        };
        

        console.log("finalState:", JSON.stringify(result, null, 2));


    }
   
    rl.close();
}

main()