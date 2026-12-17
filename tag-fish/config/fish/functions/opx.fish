function opx --description 'Run a command with secrets read from 1Password: opx [-f FILE] cmd [args]'
    # FILE (default ~/.config/op/env, machine-local, never tracked) holds NAME=op://vault/item/field lines; blank lines and
    # # comments are skipped. Each reference is read with `op read` and exported to the command only, never to the shell or
    # to disk. A variable already set and non-empty in the environment wins, so `NAME=x opx cmd` still overrides. A missing
    # file, a missing `op`, or a reference that fails to resolve warns and runs the command without that variable.
    set -l file ~/.config/op/env
    if test "$argv[1]" = -f
        set file $argv[2]
        set argv $argv[3..-1]
    end
    if not set -q argv[1]
        echo "usage: opx [-f FILE] cmd [args]" >&2
        return 2
    end

    if test -f "$file"; and command -q op
        while read -l line
            string match -rq '^\s*(?<name>[A-Za-z_][A-Za-z0-9_]*)=(?<ref>op://\S.*?)\s*$' -- $line; or continue
            set -q $name; and test -n "$$name"; and continue
            set -l value (command op read --no-newline -- $ref 2>/dev/null | string collect)
            if test -z "$value"
                echo "opx: $name: could not read $ref (op signed out?), continuing without it" >&2
                continue
            end
            set -fx $name $value
        end <$file
    else if test -f "$file"
        echo "opx: op not installed, continuing without secrets from $file" >&2
    end

    command $argv
end
