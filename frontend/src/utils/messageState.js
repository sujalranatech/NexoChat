export const compareMessages = (a, b) =>
  new Date(a.createdAt) - new Date(b.createdAt) ||
  String(a._id).localeCompare(String(b._id));
export const messageCursor = (message) =>
  btoa(
    JSON.stringify({
      t: new Date(message.createdAt).toISOString(),
      i: message._id,
    }),
  )
    .replaceAll("+", "-")
    .replaceAll("/", "_")
    .replace(/=+$/, "");
export function mergeMessages(current, incoming) {
  const result = [...current];
  for (const message of incoming) {
    const index = result.findIndex(
      (item) =>
        item._id === message._id ||
        (item.senderId === message.senderId &&
          item.clientMessageId &&
          item.clientMessageId === message.clientMessageId),
    );
    if (index < 0) result.push(message);
    else {
      const prior = result[index];
      result[index] = {
        ...prior,
        ...message,
        deliveredAt: message.deliveredAt || prior.deliveredAt || null,
        readAt: message.readAt || prior.readAt || null,
      };
      if (!String(message._id).startsWith("pending:")) {
        delete result[index].payload;
        delete result[index].error;
        result[index].status = "sent";
      }
    }
  }
  return result.sort(compareMessages);
}
export const inboxOrder = (a, b) =>
  new Date(b.lastMessage?.createdAt || 0) -
    new Date(a.lastMessage?.createdAt || 0) ||
  a.fullName.localeCompare(b.fullName);
