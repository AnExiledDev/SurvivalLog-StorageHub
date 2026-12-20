namespace StorageHub.Core;

/// <summary>
/// The station list the page last got. While the page still holds a list, the same answer is not sent again: the page
/// would only compare it with what it shows and drop it.
/// </summary>
public sealed class StationAnswers
{
    private string? _sent;

    public bool IsNew(string answer, bool pageHasList) => !pageHasList || answer != _sent;

    public void Sent(string answer) => _sent = answer;

    public void Forget() => _sent = null;
}
