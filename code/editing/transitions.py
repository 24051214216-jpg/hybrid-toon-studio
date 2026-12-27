def transition_alpha(time_s, duration, total_duration, transition_in=None, transition_out=None):
    alpha = 1.0
    if transition_in and transition_in.get("type") == "fade":
        d = max(0.001, transition_in.get("duration", 0))
        alpha = min(alpha, max(0.0, time_s / d))
    if transition_out and transition_out.get("type") == "fade":
        d = max(0.001, transition_out.get("duration", 0))
        alpha = min(alpha, max(0.0, (total_duration - time_s) / d))
    return max(0.0, min(1.0, alpha))
