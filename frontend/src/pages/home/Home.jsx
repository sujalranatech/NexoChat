import MessageContainer from "../../components/messages/MessageContainer";
import Sidebar from "../../components/sidebar/Sidebar";
import useConversation from "../../zustand/useConversation";
export default function Home() {
  const { selectedConversation } = useConversation();
  return (
    <main className="app-layout" data-chat-open={Boolean(selectedConversation)}>
      <Sidebar />
      <MessageContainer />
    </main>
  );
}
